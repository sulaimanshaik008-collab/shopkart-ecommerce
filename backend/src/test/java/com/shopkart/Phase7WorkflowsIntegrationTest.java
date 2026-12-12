package com.shopkart;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.shopkart.dto.AdminReviewCancellationRequest;
import com.shopkart.dto.CreateCancellationRequestDto;
import com.shopkart.dto.CreateOrderRequest;
import com.shopkart.dto.CreateReviewRequest;
import com.shopkart.dto.CreateShipmentRequest;
import com.shopkart.dto.GatewayOrderRequest;
import com.shopkart.dto.InitiateRefundRequest;
import com.shopkart.dto.ModerationDecisionRequest;
import com.shopkart.dto.SaveAddressRequest;
import com.shopkart.dto.UpdateReviewRequest;
import com.shopkart.dto.UpdateShipmentStatusRequest;
import com.shopkart.dto.VerifyGatewayPaymentRequest;
import com.shopkart.entity.AddressType;
import com.shopkart.entity.EmailDeliveryStatus;
import com.shopkart.entity.EmailEventType;
import com.shopkart.entity.Product;
import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import com.shopkart.service.gateway.PaymentGatewayProvider;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

class Phase7WorkflowsIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private PaymentGatewayProvider gatewayProvider;

    private CreateOrderRequest.ShippingAddressRequest sampleShipping() {
        return new CreateOrderRequest.ShippingAddressRequest(
                "Aarav Mehta",
                "+91-9876543210",
                "42 Residency Road",
                "Bengaluru",
                "Karnataka",
                "560025",
                "India");
    }

    private String signHmac(String payload) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(
                "shopkart-sandbox-hmac-key-only-for-test-simulation".getBytes(StandardCharsets.UTF_8),
                "HmacSHA256"));
        byte[] bytes = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    @Test
    void paymentGatewaySignatureVerificationRetryAndWebhookIdempotency() throws Exception {
        User customer = createUser("Rohan", "rohan@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User stranger = createUser("Stranger", "stranger@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        var category = createCategory("Audio", "audio", true);
        Product speaker = createProductWithInventory(
                category, "SK-SPK-1", "Smart Speaker", "smart-speaker",
                new BigDecimal("1500.00"), 10, 2, true, true);

        String customerToken = bearerTokenFor(customer);

        // 1. Create order with deferred gateway checkout
        CreateOrderRequest orderReq = new CreateOrderRequest(
                null,
                null,
                sampleShipping(),
                "CARD_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(speaker.getId(), 1)),
                false,
                true);

        String orderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.payments[0].status").value("PENDING"))
                .andReturn()
                .getResponse()
                .getContentAsString();

        Long orderId = objectMapper.readTree(orderRes).path("data").path("id").asLong();

        // 2. Initialize gateway order session
        String gwRes = mockMvc.perform(post("/api/v1/payments/gateway/order")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GatewayOrderRequest(orderId, "CARD_DEMO"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.sandboxMode").value(true))
                .andExpect(jsonPath("$.data.amountInPaise").value(177000))
                .andReturn()
                .getResponse()
                .getContentAsString();

        JsonNode gwData = objectMapper.readTree(gwRes).path("data");
        Long paymentId = gwData.path("paymentId").asLong();
        String gatewayOrderId = gwData.path("gatewayOrderId").asText();

        // 3. Invalid HMAC signature fails verification with 400 and records FAILED status + notification
        mockMvc.perform(post("/api/v1/payments/gateway/verify")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyGatewayPaymentRequest(
                                orderId, paymentId, gatewayOrderId, "pay_bad_01", "tampered_sig"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/payments/order/" + orderId)
                        .header("Authorization", customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("FAILED"));

        // 4. Retry initializes fresh pending session -> valid HMAC signature captures payment + advances order
        String retryRes = mockMvc.perform(post("/api/v1/payments/gateway/retry")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GatewayOrderRequest(orderId, "UPI_DEMO"))))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        JsonNode retryData = objectMapper.readTree(retryRes).path("data");
        Long retryPaymentId = retryData.path("paymentId").asLong();
        String retryGwOrderId = retryData.path("gatewayOrderId").asText();
        String validPaymentId = "pay_sbx_valid_001";
        String validSignature = gatewayProvider.generateSandboxSignature(retryGwOrderId, validPaymentId);

        mockMvc.perform(post("/api/v1/payments/gateway/verify")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyGatewayPaymentRequest(
                                orderId, retryPaymentId, retryGwOrderId, validPaymentId, validSignature))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CAPTURED"))
                .andExpect(jsonPath("$.data.gatewayPaymentId").value(validPaymentId));

        // Idempotent re-verification with same gatewayPaymentId succeeds
        mockMvc.perform(post("/api/v1/payments/gateway/verify")
                        .header("Authorization", customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyGatewayPaymentRequest(
                                orderId, retryPaymentId, retryGwOrderId, validPaymentId, validSignature))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CAPTURED"));

        // Stranger blocked from viewing transaction audit log
        mockMvc.perform(get("/api/v1/payments/order/" + orderId + "/transactions")
                        .header("Authorization", bearerTokenFor(stranger)))
                .andExpect(status().isForbidden());

        // 5. Webhook verification & replay protection
        String webhookPayload = """
                {
                  "event": "payment.captured",
                  "payload": {
                    "payment": {
                      "entity": {
                        "id": "%s",
                        "order_id": "%s",
                        "amount": 177000,
                        "currency": "INR"
                      }
                    }
                  }
                }
                """.formatted(validPaymentId, retryGwOrderId);
        String webhookSig = signHmac(webhookPayload);

        // Tampered webhook signature rejected
        mockMvc.perform(post("/api/v1/payments/webhook/razorpay")
                        .header("X-Razorpay-Signature", "invalid_webhook_sig")
                        .header("X-Razorpay-Event-Id", "evt_bad_1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isBadRequest());

        // Valid webhook processed once and deduplicated on replay
        mockMvc.perform(post("/api/v1/payments/webhook/razorpay")
                        .header("X-Razorpay-Signature", webhookSig)
                        .header("X-Razorpay-Event-Id", "evt_cap_001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("Webhook processed: payment.captured"));

        mockMvc.perform(post("/api/v1/payments/webhook/razorpay")
                        .header("X-Razorpay-Signature", webhookSig)
                        .header("X-Razorpay-Event-Id", "evt_cap_001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("Duplicate webhook event ignored idempotently"));
    }

    @Test
    void cancellationApprovalRefundAndSingleStockRestoration() throws Exception {
        User customer = createUser("Neha", "neha@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User admin = createUser("Admin", "admin.cancel@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);
        var category = createCategory("Electronics", "elec-cancel", true);
        Product keyboard = createProductWithInventory(
                category, "SK-KB-1", "Mechanical Keyboard", "mech-keyboard",
                new BigDecimal("2500.00"), 8, 2, false, false);

        String custToken = bearerTokenFor(customer);
        String adminToken = bearerTokenFor(admin);

        CreateOrderRequest orderReq = new CreateOrderRequest(
                null,
                null,
                sampleShipping(),
                "CARD_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(keyboard.getId(), 2)),
                false);

        String orderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long orderId = objectMapper.readTree(orderRes).path("data").path("id").asLong();
        assertThat(inventoryRepository.findByProductId(keyboard.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(6);

        // Customer requests cancellation -> duplicate pending request returns 409
        String cancelRes = mockMvc.perform(post("/api/v1/orders/" + orderId + "/cancellations")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateCancellationRequestDto("Ordered wrong switch type"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long cancelId = objectMapper.readTree(cancelRes).path("data").path("id").asLong();

        mockMvc.perform(post("/api/v1/orders/" + orderId + "/cancellations")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateCancellationRequestDto("Duplicate click"))))
                .andExpect(status().isConflict());

        // Customer blocked from approving cancellation
        mockMvc.perform(post("/api/v1/admin/cancellations/" + cancelId + "/approve")
                        .header("Authorization", custToken))
                .andExpect(status().isForbidden());

        // Admin approves -> order becomes CANCELLED and stock restores 6 -> 8 once
        mockMvc.perform(post("/api/v1/admin/cancellations/" + cancelId + "/approve")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new AdminReviewCancellationRequest("Approved before dispatch"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        assertThat(inventoryRepository.findByProductId(keyboard.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(8);

        // Admin issues simulated refund -> order becomes REFUNDED, duplicate refund rejected, stock remains 8
        mockMvc.perform(post("/api/v1/admin/orders/" + orderId + "/refund")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new InitiateRefundRequest(null, cancelId, null, "Customer cancellation refund"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PROCESSED"))
                .andExpect(jsonPath("$.data.simulated").value(true));

        assertThat(inventoryRepository.findByProductId(keyboard.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(8);

        mockMvc.perform(post("/api/v1/admin/orders/" + orderId + "/refund")
                        .header("Authorization", adminToken))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/orders/" + orderId + "/refunds")
                        .header("Authorization", custToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void manualShipmentTrackingTimelineAndEmailNotificationAudit() throws Exception {
        User customer = createUser("Kabir", "kabir@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User admin = createUser("AdminShip", "admin.ship@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);
        var category = createCategory("Wearables", "wearables", true);
        Product strap = createProductWithInventory(
                category, "SK-STR-1", "Leather Strap", "leather-strap",
                new BigDecimal("1100.00"), 12, 2, false, false);

        String custToken = bearerTokenFor(customer);
        String adminToken = bearerTokenFor(admin);

        CreateOrderRequest orderReq = new CreateOrderRequest(
                null, null, sampleShipping(), "UPI_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(strap.getId(), 1)),
                false);

        String orderRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long orderId = objectMapper.readTree(orderRes).path("data").path("id").asLong();

        // Customer cannot create shipment
        CreateShipmentRequest shipReq = new CreateShipmentRequest(
                orderId, "BlueDart", "BD-778899", LocalDate.now().plusDays(4), "Bengaluru Hub", "Packed safely");
        mockMvc.perform(post("/api/v1/admin/shipments")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(shipReq)))
                .andExpect(status().isForbidden());

        // Admin creates shipment and advances through SHIPPED -> OUT_FOR_DELIVERY -> DELIVERED
        String shipRes = mockMvc.perform(post("/api/v1/admin/shipments")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(shipReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.trackingMode").value("MANUAL_ADMIN"))
                .andExpect(jsonPath("$.data.status").value("PROCESSING"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long shipmentId = objectMapper.readTree(shipRes).path("data").path("id").asLong();

        for (ShipmentStatus next : List.of(
                ShipmentStatus.SHIPPED,
                ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.DELIVERED)) {
            mockMvc.perform(patch("/api/v1/admin/shipments/" + shipmentId + "/status")
                            .header("Authorization", adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new UpdateShipmentStatusRequest(
                                    next, null, null, null, "Mumbai Hub", "Milestone " + next.name()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.status").value(next.name()));
        }

        // Delivered order cannot revert shipment status backwards to PROCESSING
        mockMvc.perform(patch("/api/v1/admin/shipments/" + shipmentId + "/status")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateShipmentStatusRequest(
                                ShipmentStatus.PROCESSING, null, null, null, null, "Invalid regression"))))
                .andExpect(status().isBadRequest());

        // Customer sees full 4-step history & MANUAL_ADMIN tracking mode
        mockMvc.perform(get("/api/v1/orders/" + orderId + "/shipment")
                        .header("Authorization", custToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.trackingMode").value("MANUAL_ADMIN"))
                .andExpect(jsonPath("$.data.status").value("DELIVERED"))
                .andExpect(jsonPath("$.data.history.length()").value(4));

        // Delivered order cannot be requested for cancellation
        mockMvc.perform(post("/api/v1/orders/" + orderId + "/cancellations")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateCancellationRequestDto("Too late to cancel"))))
                .andExpect(status().isBadRequest());

        // Notifications recorded honestly as SKIPPED_UNCONFIGURED without SMTP_HOST
        mockMvc.perform(get("/api/v1/notifications/order/" + orderId)
                        .header("Authorization", custToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4));

        var logs = emailNotificationLogRepository.findByReferenceTypeAndReferenceIdOrderByCreatedAtDesc("ORDER", orderId);
        assertThat(logs)
                .extracting("eventType")
                .containsExactlyInAnyOrder(
                        EmailEventType.ORDER_CONFIRMATION,
                        EmailEventType.SHIPMENT_DISPATCHED,
                        EmailEventType.OUT_FOR_DELIVERY,
                        EmailEventType.ORDER_DELIVERED);
        assertThat(logs).allMatch(l -> l.getDeliveryStatus() == EmailDeliveryStatus.SKIPPED_UNCONFIGURED);
    }

    @Test
    void addressBookCrudOwnershipAndActiveOrderDeletionGuard() throws Exception {
        User owner = createUser("Ananya", "ananya@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User other = createUser("Other", "other.addr@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        var category = createCategory("Books", "books-addr", true);
        Product book = createProductWithInventory(
                category, "SK-BK-1", "Design Patterns", "design-patterns",
                new BigDecimal("850.00"), 5, 1, false, false);

        String ownerToken = bearerTokenFor(owner);
        String otherToken = bearerTokenFor(other);

        // Create first address -> auto-default HOME
        SaveAddressRequest homeReq = new SaveAddressRequest(
                "Ananya Sharma", "+91-9876500001", "10 MG Road", "Suite 4",
                "Bengaluru", "Karnataka", "560001", "India", AddressType.HOME, false);

        String addr1Res = mockMvc.perform(post("/api/v1/addresses")
                        .header("Authorization", ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(homeReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isDefault").value(true))
                .andExpect(jsonPath("$.data.addressLine2").value("Suite 4"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long addr1Id = objectMapper.readTree(addr1Res).path("data").path("id").asLong();

        // Create second default address -> demotes first
        SaveAddressRequest workReq = new SaveAddressRequest(
                "Ananya Sharma", "+91-9876500002", "99 Tech Park", null,
                "Hyderabad", "Telangana", "500081", "India", AddressType.WORK, true);

        String addr2Res = mockMvc.perform(post("/api/v1/addresses")
                        .header("Authorization", ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(workReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isDefault").value(true))
                .andExpect(jsonPath("$.data.addressType").value("WORK"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long addr2Id = objectMapper.readTree(addr2Res).path("data").path("id").asLong();

        // Update first address & switch default back to addr1
        SaveAddressRequest updatedReq = new SaveAddressRequest(
                "Ananya Sharma", "+91-9876500001", "12 MG Road", "Apt 5A",
                "Bengaluru", "Karnataka", "560001", "India", AddressType.HOME, null);
        mockMvc.perform(put("/api/v1/addresses/" + addr1Id)
                        .header("Authorization", ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatedReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.street").value("12 MG Road"));

        mockMvc.perform(patch("/api/v1/addresses/" + addr1Id + "/default")
                        .header("Authorization", ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isDefault").value(true));

        // Stranger cannot read or delete owner's address
        mockMvc.perform(get("/api/v1/addresses/" + addr1Id)
                        .header("Authorization", otherToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/addresses/" + addr1Id)
                        .header("Authorization", otherToken))
                .andExpect(status().isForbidden());

        // Place active order referencing addr1 -> deletion blocked cleanly with 400
        CreateOrderRequest orderReq = new CreateOrderRequest(
                null, addr1Id, sampleShipping(), "COD_DEMO",
                List.of(new CreateOrderRequest.OrderLineRequest(book.getId(), 1)),
                false);
        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated());

        mockMvc.perform(delete("/api/v1/addresses/" + addr1Id)
                        .header("Authorization", ownerToken))
                .andExpect(status().isBadRequest());

        // Unused addr2 deletes cleanly
        mockMvc.perform(delete("/api/v1/addresses/" + addr2Id)
                        .header("Authorization", ownerToken))
                .andExpect(status().isOk());
    }

    @Test
    void reviewModerationLifecycleCustomerEditAndAdminDecision() throws Exception {
        User customer = createUser("Sana", "sana@example.com", "Pass#1234", customerRole, UserStatus.ACTIVE);
        User admin = createUser("AdminRev", "admin.rev@example.com", "Pass#1234", adminRole, UserStatus.ACTIVE);
        var category = createCategory("Home", "home-rev", true);
        Product kettle = createProductWithInventory(
                category, "SK-KT-1", "Electric Kettle", "electric-kettle",
                new BigDecimal("1400.00"), 15, 2, false, false);

        String custToken = bearerTokenFor(customer);
        String adminToken = bearerTokenFor(admin);

        // Submit review -> enters PENDING
        String createdBody = mockMvc.perform(post("/api/v1/products/" + kettle.getId() + "/reviews")
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateReviewRequest(null, 4, "Heats fast", "Boils water quickly."))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long reviewId = objectMapper.readTree(createdBody).path("data").path("id").asLong();

        // Admin moderation queue sees PENDING review; non-admin rejected
        mockMvc.perform(get("/api/v1/admin/reviews?status=PENDING")
                        .header("Authorization", custToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/reviews?status=PENDING")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalItems").value(1));

        // Admin rejects with reason -> customer sees REJECTED + reason in /reviews/my
        mockMvc.perform(patch("/api/v1/admin/reviews/" + reviewId + "/reject")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ModerationDecisionRequest("Please expand on build quality"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.moderationReason").value("Please expand on build quality"));

        mockMvc.perform(get("/api/v1/reviews/my")
                        .header("Authorization", custToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("REJECTED"));

        // Customer edits review -> resets to PENDING -> admin approves -> publicly visible
        mockMvc.perform(put("/api/v1/reviews/" + reviewId)
                        .header("Authorization", custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateReviewRequest(5, "Solid steel body", "Boils quickly and sturdy handle."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"));

        mockMvc.perform(patch("/api/v1/admin/reviews/" + reviewId + "/approve")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(get("/api/v1/products/" + kettle.getId() + "/reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].rating").value(5));
    }
}
