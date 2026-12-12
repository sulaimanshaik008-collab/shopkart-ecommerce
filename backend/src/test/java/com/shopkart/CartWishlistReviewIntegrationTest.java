package com.shopkart;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.shopkart.dto.CartItemRequest;
import com.shopkart.dto.CreateOrderRequest;
import com.shopkart.dto.CreateReviewRequest;
import com.shopkart.dto.UpdateCartQuantityRequest;
import com.shopkart.entity.Category;
import com.shopkart.entity.Product;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class CartWishlistReviewIntegrationTest extends BaseIntegrationTest {

    @Test
    void managesCartWithServerPricingAndStockValidation() throws Exception {
        User customer = createUser("Priya", "priya@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        Category category = createCategory("Accessories", "accessories", true);
        Product watch = createProductWithInventory(
                category, "SK-WT-01", "Minimalist Watch", "minimalist-watch",
                new BigDecimal("600.00"), 3, 1, false, false);

        String token = bearerTokenFor(customer);

        // Add 1 unit -> subtotal 600.00 (< 999.00, shipping 99.00, GST 108.00, total 807.00)
        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CartItemRequest(watch.getId(), 1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.subtotal").value(600.00))
                .andExpect(jsonPath("$.data.shippingFee").value(99.00))
                .andExpect(jsonPath("$.data.taxAmount").value(108.00))
                .andExpect(jsonPath("$.data.total").value(807.00));

        // Update to 2 units -> subtotal 1200.00 (>= 999.00, free shipping 0.00, GST 216.00, total 1416.00)
        mockMvc.perform(put("/api/v1/cart/items/" + watch.getId())
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateCartQuantityRequest(2))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemCount").value(2))
                .andExpect(jsonPath("$.data.shippingFee").value(0.00))
                .andExpect(jsonPath("$.data.total").value(1416.00));

        // Exceeding stock fails with 422
        mockMvc.perform(put("/api/v1/cart/items/" + watch.getId())
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateCartQuantityRequest(10))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.success").value(false));

        // Remove item
        mockMvc.perform(delete("/api/v1/cart/items/" + watch.getId())
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemCount").value(0))
                .andExpect(jsonPath("$.data.total").value(0.00));
    }

    @Test
    void managesWishlistAndVerifiedPurchaseReviews() throws Exception {
        User customer = createUser("Marcus", "marcus@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User other = createUser("Other", "other@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        Category category = createCategory("Sports", "sports", true);
        Product mat = createProductWithInventory(
                category, "SK-SP-01", "Cork Yoga Mat", "cork-yoga-mat",
                new BigDecimal("1100.00"), 10, 2, false, false);

        String token = bearerTokenFor(customer);

        // Wishlist add, duplicate, get, remove
        mockMvc.perform(post("/api/v1/wishlist/items/" + mat.getId())
                        .header("Authorization", token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.items.length()").value(1));

        mockMvc.perform(post("/api/v1/wishlist/items/" + mat.getId())
                        .header("Authorization", token))
                .andExpect(status().isConflict());

        mockMvc.perform(delete("/api/v1/wishlist/items/" + mat.getId())
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items.length()").value(0));

        // Cannot forge review for another user
        CreateReviewRequest spoofed = new CreateReviewRequest(other.getId(), 5, "Great", "Loved it");
        mockMvc.perform(post("/api/v1/products/" + mat.getId() + "/reviews")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(spoofed)))
                .andExpect(status().isForbidden());

        // Place an order first so verifiedPurchase becomes true
        CreateOrderRequest orderReq = new CreateOrderRequest(
                null,
                null,
                new CreateOrderRequest.ShippingAddressRequest(
                        "Marcus", "+91-9888877777", "12 MG Road", "Bengaluru", "KA", "560001", "India"),
                "UPI_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(mat.getId(), 1)),
                false);
        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated());

        // Submit review as authenticated customer -> enters PENDING moderation
        CreateReviewRequest validReview = new CreateReviewRequest(null, 5, "Solid grip", "Excellent cork surface");
        String createdBody = mockMvc.perform(post("/api/v1/products/" + mat.getId() + "/reviews")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReview)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.rating").value(5))
                .andExpect(jsonPath("$.data.isVerifiedPurchase").value(true))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long reviewId = objectMapper.readTree(createdBody).path("data").path("id").asLong();

        // Duplicate review rejected with 409
        mockMvc.perform(post("/api/v1/products/" + mat.getId() + "/reviews")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReview)))
                .andExpect(status().isConflict());

        // Pending reviews are excluded from public catalog until approved
        mockMvc.perform(get("/api/v1/products/" + mat.getId() + "/reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        // Admin approves the review -> now publicly visible
        User admin = createUser("Admin Mod", "mod@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);
        mockMvc.perform(patch("/api/v1/admin/reviews/" + reviewId + "/approve")
                        .header("Authorization", bearerTokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(get("/api/v1/products/" + mat.getId() + "/reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
    }
}
