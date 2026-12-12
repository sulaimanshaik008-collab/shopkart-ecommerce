package com.shopkart.controller;

import com.shopkart.dto.AdminReviewCancellationRequest;
import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CancellationRequestDto;
import com.shopkart.dto.InitiateRefundRequest;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.RefundDto;
import com.shopkart.entity.CancellationStatus;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.CancellationAndRefundService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Cancellations & Refunds", description = "Admin moderation for cancellations and refund execution")
public class AdminCancellationController {

    private final CancellationAndRefundService cancellationService;

    public AdminCancellationController(CancellationAndRefundService cancellationService) {
        this.cancellationService = cancellationService;
    }

    @GetMapping("/cancellations")
    @Operation(summary = "List cancellation requests (Admin only)")
    public ResponseEntity<ApiResponse<PagedResponse<CancellationRequestDto>>> listCancellations(
            @RequestParam(required = false) CancellationStatus status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Cancellation requests retrieved",
                cancellationService.getAllCancellations(status, page, pageSize)));
    }

    @PostMapping("/cancellations/{id}/approve")
    @Operation(summary = "Approve a pending cancellation request and restore stock (Admin only)")
    public ResponseEntity<ApiResponse<CancellationRequestDto>> approveCancellation(
            @PathVariable Long id,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @RequestBody(required = false) AdminReviewCancellationRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Cancellation request approved and inventory restored",
                cancellationService.approveCancellation(id, principal != null ? principal.getId() : null, request)));
    }

    @PostMapping("/cancellations/{id}/reject")
    @Operation(summary = "Reject a pending cancellation request with reason (Admin only)")
    public ResponseEntity<ApiResponse<CancellationRequestDto>> rejectCancellation(
            @PathVariable Long id,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody AdminReviewCancellationRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Cancellation request rejected",
                cancellationService.rejectCancellation(id, principal != null ? principal.getId() : null, request)));
    }

    @PostMapping("/orders/{orderId}/refund")
    @Operation(summary = "Initiate a refund for an eligible captured order payment (Admin only)")
    public ResponseEntity<ApiResponse<RefundDto>> initiateRefund(
            @PathVariable Long orderId,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody(required = false) InitiateRefundRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Refund processed",
                cancellationService.initiateRefund(orderId, principal != null ? principal.getId() : null, request)));
    }
}
