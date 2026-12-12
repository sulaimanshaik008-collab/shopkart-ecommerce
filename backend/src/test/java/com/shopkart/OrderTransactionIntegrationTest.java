package com.shopkart;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.shopkart.dto.CartItemRequest;
import com.shopkart.dto.CreateOrderRequest;
import com.shopkart.dto.CreatePaymentRequest;
import com.shopkart.dto.OrderDto;
import com.shopkart.dto.UpdateOrderStatusRequest;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.MovementType;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.PaymentStatus;
import com.shopkart.entity.Product;
import com.shopkart.entity.StockMovement;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class OrderTransactionIntegrationTest extends BaseIntegrationTest {

    private CreateOrderRequest.ShippingAddressRequest sampleAddress() {
        return new CreateOrderRequest.ShippingAddressRequest(
                "Aarav Mehta",
                "+91-9876543210",
                "42 Residency Road",
                "Bengaluru",
                "Karnataka",
                "560025",
                "India");
    }

    @Test
    void placesOrderFromCartAtomicallyAndClearsCart() throws Exception {
        User customer = createUser("Aarav", "aarav@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        var category = createCategory("Electronics", "electronics", true);
        Product headphones = createProductWithInventory(
                category, "SK-HD-1", "Studio Headphones", "studio-headphones",
                new BigDecimal("1200.00"), 10, 2, true, true);

        String token = bearerTokenFor(customer);

        mockMvc.perform(post("/api/v1/cart/items")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CartItemRequest(headphones.getId(), 2))))
                .andExpect(status().isOk());

        CreateOrderRequest orderRequest = new CreateOrderRequest(
                null, null, sampleAddress(), "CARD_DEMO", null, true);

        // Subtotal = 2400.00, Shipping = 0.00, GST (18%) = 432.00, Total = 2832.00
        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.subtotal").value(2400.00))
                .andExpect(jsonPath("$.data.shippingFee").value(0.00))
                .andExpect(jsonPath("$.data.taxAmount").value(432.00))
                .andExpect(jsonPath("$.data.totalAmount").value(2832.00))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.payments[0].paymentMethod").value("CARD"))
                .andExpect(jsonPath("$.data.payments[0].status").value("CAPTURED"));

        Inventory updatedInv = inventoryRepository.findByProductId(headphones.getId()).orElseThrow();
        assertThat(updatedInv.getQuantityOnHand()).isEqualTo(8);

        List<StockMovement> movements = stockMovementRepository.findByProductIdOrderByCreatedAtDesc(headphones.getId());
        assertThat(movements).hasSize(1);
        assertThat(movements.get(0).getMovementType()).isEqualTo(MovementType.ORDER_PLACED);
        assertThat(movements.get(0).getQuantityDelta()).isEqualTo(-2);
        assertThat(movements.get(0).getBalanceAfter()).isEqualTo(8);

        // Cart is cleared
        mockMvc.perform(get("/api/v1/cart")
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemCount").value(0));
    }

    @Test
    void rollsBackEntireTransactionWhenAnyOrderLineLacksStock() throws Exception {
        User customer = createUser("Elena", "elena@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        var category = createCategory("Gadgets", "gadgets", true);
        Product itemA = createProductWithInventory(
                category, "SK-A", "Item A", "item-a",
                new BigDecimal("500.00"), 5, 1, false, false);
        Product itemB = createProductWithInventory(
                category, "SK-B", "Item B", "item-b",
                new BigDecimal("600.00"), 1, 1, false, false);

        CreateOrderRequest orderRequest = new CreateOrderRequest(
                null,
                null,
                sampleAddress(),
                "COD_DEMO",
                List.of(
                        new CreateOrderRequest.OrderLineRequest(itemA.getId(), 2),
                        new CreateOrderRequest.OrderLineRequest(itemB.getId(), 3)),
                false);

        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", bearerTokenFor(customer))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.success").value(false));

        // Item A inventory must remain untouched due to @Transactional rollback
        assertThat(inventoryRepository.findByProductId(itemA.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(5);
        assertThat(inventoryRepository.findByProductId(itemB.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(1);
        assertThat(orderRepository.count()).isZero();
        assertThat(stockMovementRepository.count()).isZero();
    }

    @Test
    void enforcesOwnershipAndRestoresStockIdempotentlyOnCancelAndRefund() throws Exception {
        User owner = createUser("Owner", "owner@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User stranger = createUser("Stranger", "stranger@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User admin = createUser("Admin", "admin@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);

        var category = createCategory("Home", "home", true);
        Product lamp = createProductWithInventory(
                category, "SK-LMP", "Desk Lamp", "desk-lamp",
                new BigDecimal("1000.00"), 10, 2, false, false);

        CreateOrderRequest orderRequest = new CreateOrderRequest(
                null,
                null,
                sampleAddress(),
                "UPI_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(lamp.getId(), 3)),
                false);

        String responseBody = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", bearerTokenFor(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        Long orderId = objectMapper.readTree(responseBody).path("data").path("id").asLong();
        assertThat(inventoryRepository.findByProductId(lamp.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(7);

        // Stranger cannot view order or create/view payments
        String strangerToken = bearerTokenFor(stranger);
        mockMvc.perform(get("/api/v1/orders/" + orderId)
                        .header("Authorization", strangerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/payments/order/" + orderId)
                        .header("Authorization", strangerToken))
                .andExpect(status().isForbidden());

        // Owner cannot change order status (Admin only)
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", bearerTokenFor(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateOrderStatusRequest(OrderStatus.CANCELLED, null))))
                .andExpect(status().isForbidden());

        // Owner payment mismatch rejected (400), matching amount accepted (201)
        mockMvc.perform(post("/api/v1/payments")
                        .header("Authorization", bearerTokenFor(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreatePaymentRequest(orderId, "CARD_DEMO", null, new BigDecimal("10.00"), null))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/payments")
                        .header("Authorization", bearerTokenFor(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreatePaymentRequest(orderId, "CARD_DEMO", null, new BigDecimal("3540.00"), PaymentStatus.CAPTURED))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("CAPTURED"));

        // Admin cancels order -> stock restored from 7 back to 10, payments marked REFUNDED
        String adminToken = bearerTokenFor(admin);
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateOrderStatusRequest(OrderStatus.CANCELLED, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        assertThat(inventoryRepository.findByProductId(lamp.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(10);

        // Transitioning CANCELLED -> REFUNDED does not double-restore stock
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateOrderStatusRequest(OrderStatus.REFUNDED, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REFUNDED"));

        assertThat(inventoryRepository.findByProductId(lamp.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(10);

        var orderPayments = paymentRepository.findByOrderIdOrderByCreatedAtDesc(orderId);
        assertThat(orderPayments).allMatch(p -> p.getStatus() == PaymentStatus.REFUNDED);
    }
}
