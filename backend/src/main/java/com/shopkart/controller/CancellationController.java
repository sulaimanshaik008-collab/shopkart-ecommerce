package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CancellationRequestDto;
import com.shopkart.dto.CreateCancellationRequestDto;
import com.shopkart.dto.OrderDto;
import com.shopkart.dto.RefundDto;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.CancellationAndRefundService;
import com.shopkart.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Cancellations & Refunds", description = "Customer cancellation requests and refund status APIs")
public class CancellationController {

    private final CancellationAndRefundService cancellationService;
    private final OrderService orderService;

    public CancellationController(
            CancellationAndRefundService cancellationService,
            OrderService orderService) {
        this.cancellationService = cancellationService;
        this.orderService = orderService;
    }

    @PostMapping("/orders/{orderId}/cancellations")
    @Operation(summary = "Submit a customer order cancellation request")
    public ResponseEntity<ApiResponse<CancellationRequestDto>> requestCancellation(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId,
            @Valid @RequestBody CreateCancellationRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Cancellation request submitted successfully",
                        cancellationService.requestCancellation(orderId, principal.getId(), request)));
    }

    @GetMapping("/orders/{orderId}/cancellations")
    @Operation(summary = "View cancellation requests for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<List<CancellationRequestDto>>> getOrderCancellations(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId) {
        verifyOrderOwnership(principal, orderId);
        return ResponseEntity.ok(ApiResponse.ok(
                "Cancellation requests retrieved",
                cancellationService.getOrderCancellations(orderId)));
    }

    @GetMapping("/orders/{orderId}/refunds")
    @Operation(summary = "View refund records for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<List<RefundDto>>> getOrderRefunds(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId) {
        verifyOrderOwnership(principal, orderId);
        return ResponseEntity.ok(ApiResponse.ok(
                "Order refunds retrieved",
                cancellationService.getOrderRefunds(orderId)));
    }

    @GetMapping("/cancellations/my")
    @Operation(summary = "List authenticated customer's cancellation requests")
    public ResponseEntity<ApiResponse<List<CancellationRequestDto>>> getMyCancellations(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Cancellation requests retrieved",
                cancellationService.getMyCancellations(principal.getId())));
    }

    private void verifyOrderOwnership(ShopKartUserDetails principal, Long orderId) {
        OrderDto order = orderService.getOrderById(orderId);
        if (!principal.isAdmin() && !order.customerId().equals(principal.getId())) {
            throw new AccessDeniedException("You do not have permission to view this order's records");
        }
    }
}
