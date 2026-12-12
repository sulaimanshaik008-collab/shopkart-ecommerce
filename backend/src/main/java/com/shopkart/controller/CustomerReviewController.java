package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.ReviewDto;
import com.shopkart.dto.UpdateReviewRequest;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reviews")
@Tag(name = "My Reviews", description = "Customer review status, editing, and deletion APIs")
public class CustomerReviewController {

    private final ReviewService reviewService;

    public CustomerReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/my")
    @Operation(summary = "Retrieve reviews submitted by the authenticated customer across all moderation states")
    public ResponseEntity<ApiResponse<List<ReviewDto>>> getMyReviews(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "My reviews retrieved successfully",
                reviewService.getMyReviews(principal.getId())));
    }

    @PutMapping("/{reviewId}")
    @Operation(summary = "Edit an existing product review (owner or Admin)")
    public ResponseEntity<ApiResponse<ReviewDto>> updateReview(
            @PathVariable Long reviewId,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody UpdateReviewRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Review updated and queued for moderation",
                reviewService.updateReview(reviewId, principal.getId(), principal.isAdmin(), request)));
    }

    @DeleteMapping("/{reviewId}")
    @Operation(summary = "Delete a product review (owner or Admin)")
    public ResponseEntity<ApiResponse<Void>> deleteReview(
            @PathVariable Long reviewId,
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        reviewService.deleteReview(reviewId, principal.getId(), principal.isAdmin());
        return ResponseEntity.ok(ApiResponse.ok("Review deleted successfully", null));
    }
}
