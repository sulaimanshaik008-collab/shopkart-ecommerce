package com.shopkart;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.shopkart.dto.CategoryRequest;
import com.shopkart.dto.ProductRequest;
import com.shopkart.dto.UpdateProfileRequest;
import com.shopkart.dto.UpdateStockRequest;
import com.shopkart.entity.Category;
import com.shopkart.entity.Product;
import com.shopkart.entity.ProductSpecification;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class CatalogAndSecurityIntegrationTest extends BaseIntegrationTest {

    @Test
    void publicCatalogSearchFilterAndPaginationWork() throws Exception {
        Category electronics = createCategory("Electronics", "electronics", true);
        createCategory("Archived", "archived", false);

        createProductWithInventory(
                electronics, "SK-101", "Wireless Headphones", "wireless-headphones",
                new BigDecimal("1499.00"), 15, 5, true, true);
        createProductWithInventory(
                electronics, "SK-102", "USB-C Hub", "usb-c-hub",
                new BigDecimal("799.00"), 0, 5, false, false);

        mockMvc.perform(get("/api/v1/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].name").value("Electronics"));

        mockMvc.perform(get("/api/v1/products")
                        .param("search", "headphones")
                        .param("inStockOnly", "true")
                        .param("minPrice", "1000")
                        .param("maxPrice", "2000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalItems").value(1))
                .andExpect(jsonPath("$.data.items[0].sku").value("SK-101"))
                .andExpect(jsonPath("$.data.items[0].specifications[0].label").value("Warranty"));

        mockMvc.perform(get("/api/v1/products/featured"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(get("/api/v1/products/trending"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void enforcesRoleBasedAccessOnAdminAndUserEndpoints() throws Exception {
        User customerA = createUser("Customer A", "cust.a@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User customerB = createUser("Customer B", "cust.b@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User admin = createUser("Admin", "admin@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);

        CategoryRequest catReq = new CategoryRequest("Books", "books", "Books category", null, true);

        // Anonymous rejected with 401
        mockMvc.perform(post("/api/v1/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(catReq)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/inventory/low-stock"))
                .andExpect(status().isUnauthorized());

        // Customer rejected with 403 on admin endpoints
        String customerToken = bearerTokenFor(customerA);
        mockMvc.perform(post("/api/v1/categories")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(catReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/orders")
                        .header("Authorization", customerToken))
                .andExpect(status().isForbidden());

        // Customer cannot read or update another user's profile
        mockMvc.perform(get("/api/v1/users/" + customerB.getId())
                        .header("Authorization", customerToken))
                .andExpect(status().isForbidden());

        // Customer can read and update their own profile
        mockMvc.perform(put("/api/v1/users/" + customerA.getId() + "/profile")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateProfileRequest("Customer A Updated", "+91-9000011111", null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Customer A Updated"));

        // Admin can create category, product, adjust inventory, and deactivate product
        String adminToken = bearerTokenFor(admin);
        mockMvc.perform(post("/api/v1/categories")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(catReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.slug").value("books"));

        Category books = categoryRepository.findAll().get(0);
        ProductRequest prodReq = new ProductRequest(
                books.getId(),
                "SK-BK-001",
                "Clean Architecture",
                "clean-architecture",
                "Foundry",
                "Architecture guide",
                "Full guide to clean architecture",
                new BigDecimal("650.00"),
                new BigDecimal("800.00"),
                4,
                5,
                List.of("https://example.com/book.jpg"),
                List.of(new ProductSpecification("Pages", "412")),
                true,
                false,
                true);

        mockMvc.perform(post("/api/v1/products")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(prodReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.stock").value(4))
                .andExpect(jsonPath("$.data.stockStatus").value("LOW_STOCK"));

        Product created = productRepository.findBySku("SK-BK-001").orElseThrow();

        mockMvc.perform(get("/api/v1/inventory/low-stock")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(put("/api/v1/inventory/product/" + created.getId())
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateStockRequest(25, 5, "Restocked batch", null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.quantityOnHand").value(25))
                .andExpect(jsonPath("$.data.stockStatus").value("IN_STOCK"));

        mockMvc.perform(get("/api/v1/inventory/product/" + created.getId() + "/movements")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        mockMvc.perform(patch("/api/v1/products/" + created.getId() + "/deactivate")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isActive").value(false));
    }

    @Test
    void apiResponsesIncludeHardenedSecurityHeaders() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
                .andExpect(header().string("Permissions-Policy", "camera=(), microphone=(), geolocation=()"));
    }

    @Test
    void unsupportedHttpMethodsReturnStructuredJson405() throws Exception {
        User customer = createUser("Method Tester", "method.test@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        mockMvc.perform(delete("/api/v1/auth/login")
                        .header("Authorization", bearerTokenFor(customer)))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("HTTP method DELETE is not supported for this endpoint"));
    }
}
