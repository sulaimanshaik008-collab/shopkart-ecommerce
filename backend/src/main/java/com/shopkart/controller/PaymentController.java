package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CreatePaymentRequest;
import com.shopkart.dto.GatewayOrderRequest;
import com.shopkart.dto.GatewayOrderResponse;
import com.shopkart.dto.OrderDto;
import com.shopkart.dto.PaymentDto;
import com.shopkart.dto.PaymentTransactionDto;
import com.shopkart.dto.RecordPaymentFailureRequest;
import com.shopkart.dto.VerifyGatewayPaymentRequest;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.OrderService;
import com.shopkart.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/payments")
@Tag(name = "Payments", description = "Payment gateway order creation, HMAC verification, webhooks, retry, and history APIs")
public class PaymentController {

    private final PaymentService paymentService;
    private final OrderService orderService;

    public PaymentController(PaymentService paymentService, OrderService orderService) {
        this.paymentService = paymentService;
        this.orderService = orderService;
    }

    @PostMapping
    @Operation(summary = "Record a demo payment for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<PaymentDto>> createPayment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody CreatePaymentRequest request) {
        verifyOrderOwnership(principal, request.orderId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Payment recorded successfully", paymentService.createDemoPayment(request)));
    }

    @PostMapping("/gateway/order")
    @Operation(summary = "Create or resume a payment gateway order session (owner or Admin)")
    public ResponseEntity<ApiResponse<GatewayOrderResponse>> createGatewayOrder(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody GatewayOrderRequest request) {
        verifyOrderOwnership(principal, request.orderId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Gateway order initialized",
                        paymentService.createGatewayOrder(request)));
    }

    @PostMapping("/gateway/retry")
    @Operation(summary = "Create a new payment retry session for an unpaid/failed order (owner or Admin)")
    public ResponseEntity<ApiResponse<GatewayOrderResponse>> retryGatewayPayment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody GatewayOrderRequest request) {
        verifyOrderOwnership(principal, request.orderId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Gateway retry session initialized",
                        paymentService.retryGatewayPayment(request)));
    }

    @PostMapping("/gateway/verify")
    @Operation(summary = "Verify payment gateway signature server-side and capture order payment")
    public ResponseEntity<ApiResponse<PaymentDto>> verifyGatewayPayment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody VerifyGatewayPaymentRequest request) {
        verifyOrderOwnership(principal, request.orderId());
        return ResponseEntity.ok(ApiResponse.ok(
                "Payment verified and captured",
                paymentService.verifyGatewayPayment(request)));
    }

    @PostMapping("/gateway/sandbox-complete")
    @Operation(summary = "Complete a sandbox-mode gateway payment (disabled when live keys are configured)")
    public ResponseEntity<ApiResponse<PaymentDto>> completeSandboxPayment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @RequestBody Map<String, Object> body) {
        Long orderId = body.get("orderId") != null ? Long.valueOf(String.valueOf(body.get("orderId"))) : null;
        if (orderId == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("orderId is required"));
        }
        verifyOrderOwnership(principal, orderId);
        Long paymentId = body.get("paymentId") != null ? Long.valueOf(String.valueOf(body.get("paymentId"))) : null;
        String gatewayOrderId = body.get("gatewayOrderId") != null ? String.valueOf(body.get("gatewayOrderId")) : null;
        return ResponseEntity.ok(ApiResponse.ok(
                "Sandbox payment completed and signature-verified",
                paymentService.completeSandboxPayment(orderId, paymentId, gatewayOrderId)));
    }

    @PostMapping("/gateway/fail")
    @Operation(summary = "Record a failed or cancelled gateway payment attempt (owner or Admin)")
    public ResponseEntity<ApiResponse<PaymentDto>> recordFailure(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody RecordPaymentFailureRequest request) {
        verifyOrderOwnership(principal, request.orderId());
        return ResponseEntity.ok(ApiResponse.ok(
                "Payment failure recorded",
                paymentService.recordPaymentFailure(request)));
    }

    @PostMapping("/webhook/razorpay")
    @Operation(summary = "Verify and process Razorpay webhook events idempotently")
    public ResponseEntity<ApiResponse<String>> handleWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature,
            @RequestHeader(value = "X-Razorpay-Event-Id", required = false) String eventId) {
        String outcome = paymentService.processRazorpayWebhook(rawPayload, signature, eventId);
        return ResponseEntity.ok(ApiResponse.ok(outcome, outcome));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve payment details by ID (owner or Admin)")
    public ResponseEntity<ApiResponse<PaymentDto>> getPayment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long id) {
        PaymentDto payment = paymentService.getPaymentById(id);
        verifyOrderOwnership(principal, payment.orderId());
        return ResponseEntity.ok(ApiResponse.ok("Payment retrieved successfully", payment));
    }

    @GetMapping("/order/{orderId}")
    @Operation(summary = "Retrieve payments for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<List<PaymentDto>>> getPaymentsByOrder(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId) {
        verifyOrderOwnership(principal, orderId);
        return ResponseEntity.ok(ApiResponse.ok(
                "Order payments retrieved successfully",
                paymentService.getPaymentsByOrderId(orderId)));
    }

    @GetMapping("/order/{orderId}/transactions")
    @Operation(summary = "Retrieve payment transaction audit log for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<List<PaymentTransactionDto>>> getOrderTransactions(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId) {
        verifyOrderOwnership(principal, orderId);
        return ResponseEntity.ok(ApiResponse.ok(
                "Payment transactions retrieved successfully",
                paymentService.getTransactionsByOrderId(orderId)));
    }

    private void verifyOrderOwnership(ShopKartUserDetails principal, Long orderId) {
        OrderDto order = orderService.getOrderById(orderId);
        if (!principal.isAdmin() && !order.customerId().equals(principal.getId())) {
            throw new AccessDeniedException("You do not have permission to access payments for this order");
        }
    }
}
