package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.ModerationDecisionRequest;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.ReviewDto;
import com.shopkart.entity.ReviewStatus;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/reviews")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Review Moderation", description = "Approve, reject, or delete customer reviews (Admin only)")
public class AdminReviewController {

    private final ReviewService reviewService;

    public AdminReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    @Operation(summary = "List product reviews filtered by moderation status (Admin only)")
    public ResponseEntity<ApiResponse<PagedResponse<ReviewDto>>> listReviews(
            @RequestParam(required = false) ReviewStatus status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Reviews retrieved successfully",
                reviewService.getAdminReviews(status, page, pageSize)));
    }

    @PatchMapping("/{id}/approve")
    @Operation(summary = "Approve a customer review for public display (Admin only)")
    public ResponseEntity<ApiResponse<ReviewDto>> approveReview(
            @PathVariable Long id,
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Review approved",
                reviewService.approveReview(id, principal != null ? principal.getId() : null)));
    }

    @PatchMapping("/{id}/reject")
    @Operation(summary = "Reject a customer review with a moderation reason (Admin only)")
    public ResponseEntity<ApiResponse<ReviewDto>> rejectReview(
            @PathVariable Long id,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody ModerationDecisionRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Review rejected",
                reviewService.rejectReview(id, principal != null ? principal.getId() : null, request.reason())));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an inappropriate review (Admin only)")
    public ResponseEntity<ApiResponse<Void>> deleteReview(
            @PathVariable Long id,
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        reviewService.deleteReview(id, principal != null ? principal.getId() : null, true);
        return ResponseEntity.ok(ApiResponse.ok("Review deleted successfully", null));
    }
}
