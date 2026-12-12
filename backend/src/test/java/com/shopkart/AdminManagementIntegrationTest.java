package com.shopkart;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.shopkart.dto.CategoryRequest;
import com.shopkart.dto.CreateOrderRequest;
import com.shopkart.dto.ProductRequest;
import com.shopkart.dto.UpdateOrderStatusRequest;
import com.shopkart.entity.Category;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Product;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class AdminManagementIntegrationTest extends BaseIntegrationTest {

    @Test
    void adminCategoryAndProductLifecycleHandlesConflictsAndValidation() throws Exception {
        User admin = createUser("Admin User", "admin.ops@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);
        String adminToken = bearerTokenFor(admin);

        // Create and deactivate category, then list with includeInactive=true and reactivate via PUT
        CategoryRequest createCat = new CategoryRequest("Audio Gear", "audio-gear", "Speakers & headphones", null, true);
        String catResp = mockMvc.perform(post("/api/v1/categories")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createCat)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long categoryId = objectMapper.readTree(catResp).path("data").path("id").asLong();

        // Duplicate category name -> 409 Conflict
        mockMvc.perform(post("/api/v1/categories")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createCat)))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/v1/categories/" + categoryId + "/deactivate")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isActive").value(false));

        mockMvc.perform(get("/api/v1/categories").param("includeInactive", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].isActive").value(false));

        CategoryRequest reactivateCat = new CategoryRequest("Pro Audio", "pro-audio", "Studio gear", null, true);
        mockMvc.perform(put("/api/v1/categories/" + categoryId)
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reactivateCat)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Pro Audio"))
                .andExpect(jsonPath("$.data.isActive").value(true));

        // Create two products and verify duplicate SKU rejection + update + validation error
        ProductRequest firstProd = new ProductRequest(
                categoryId, "SK-AUD-1", "Monitor One", "monitor-one", "ShopAudio",
                "Studio monitor", "Balanced acoustic studio monitor.", new BigDecimal("1999.00"),
                new BigDecimal("2499.00"), 12, 3, List.of(), List.of(), true, false, true);
        String prodResp = mockMvc.perform(post("/api/v1/products")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(firstProd)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long productId = objectMapper.readTree(prodResp).path("data").path("id").asLong();

        // Duplicate SKU -> 409 Conflict
        ProductRequest dupSku = new ProductRequest(
                categoryId, "SK-AUD-1", "Other Name", "other-name", "ShopAudio",
                "Desc", "Full desc", new BigDecimal("999.00"), null, 5, 2, null, null, false, false, true);
        mockMvc.perform(post("/api/v1/products")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dupSku)))
                .andExpect(status().isConflict());

        // Blank SKU validation -> 400 Bad Request with fieldErrors
        ProductRequest invalidProd = new ProductRequest(
                categoryId, "", "Bad SKU", "bad-sku", "ShopAudio",
                "Desc", "Full desc", new BigDecimal("999.00"), null, 5, 2, null, null, false, false, true);
        mockMvc.perform(post("/api/v1/products")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidProd)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.sku").exists());

        ProductRequest updateProd = new ProductRequest(
                categoryId, "SK-AUD-1", "Monitor One Mk2", "monitor-one", "ShopAudio",
                "Updated monitor", "Updated full description.", new BigDecimal("2199.00"),
                new BigDecimal("2599.00"), null, null, List.of(), List.of(), true, true, true);
        mockMvc.perform(put("/api/v1/products/" + productId)
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateProd)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Monitor One Mk2"))
                .andExpect(jsonPath("$.data.price").value(2199.00));
    }

    @Test
    void adminUserDirectoryAndOrderTransitionsEnforceSecurityAndRules() throws Exception {
        User customer = createUser("Jane Customer", "jane.dir@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User admin = createUser("Store Admin", "admin.dir@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);
        Category category = createCategory("Accessories", "accessories", true);
        Product watch = createProductWithInventory(
                category, "SK-W-10", "Minimal Watch", "minimal-watch",
                new BigDecimal("1500.00"), 10, 2, true, false);

        String adminToken = bearerTokenFor(admin);
        String customerToken = bearerTokenFor(customer);

        // User directory: accessible to ADMIN without exposing passwordHash
        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(content().string(not(containsString("passwordHash"))));

        // Customer places an order, admin lists & updates status, verifies terminal rules
        CreateOrderRequest orderReq = new CreateOrderRequest(
                null,
                null,
                new CreateOrderRequest.ShippingAddressRequest(
                        "Jane Customer", "+91-9876543210", "12 MG Road", "Bengaluru", "KA", "560001", "India"),
                "CARD_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(watch.getId(), 1)),
                false);
        String orderBody = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long orderId = objectMapper.readTree(orderBody).path("data").path("id").asLong();

        mockMvc.perform(get("/api/v1/orders")
                        .param("status", "PENDING")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalItems").value(1));

        // Transition PENDING -> DELIVERED -> REFUNDED; DELIVERED -> PENDING rejected (400)
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest(OrderStatus.DELIVERED, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("DELIVERED"));

        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest(OrderStatus.PENDING, null))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest(OrderStatus.REFUNDED, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));

        // REFUNDED cannot transition further
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest(OrderStatus.CANCELLED, null))))
                .andExpect(status().isBadRequest());
    }
}
