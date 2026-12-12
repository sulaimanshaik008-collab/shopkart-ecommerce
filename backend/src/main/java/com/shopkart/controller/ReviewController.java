package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CreateReviewRequest;
import com.shopkart.dto.ReviewDto;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.ReviewService;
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
@RequestMapping("/api/v1/products/{productId}/reviews")
@Tag(name = "Reviews", description = "Product reviews and verified-purchase review submission APIs")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    @Operation(summary = "Retrieve reviews for a product")
    public ResponseEntity<ApiResponse<List<ReviewDto>>> getProductReviews(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Reviews retrieved successfully",
                reviewService.getProductReviews(productId)));
    }

    @PostMapping
    @Operation(summary = "Create a product review as the authenticated user")
    public ResponseEntity<ApiResponse<ReviewDto>> createReview(
            @PathVariable Long productId,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody CreateReviewRequest request) {
        Long targetUserId = request.userId() != null ? request.userId() : principal.getId();
        if (!principal.isAdmin() && !targetUserId.equals(principal.getId())) {
            throw new AccessDeniedException("You cannot submit a review on behalf of another user");
        }

        CreateReviewRequest resolved = new CreateReviewRequest(
                targetUserId,
                request.rating(),
                request.title(),
                request.comment());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Review submitted successfully",
                        reviewService.createReview(productId, resolved)));
    }
}
