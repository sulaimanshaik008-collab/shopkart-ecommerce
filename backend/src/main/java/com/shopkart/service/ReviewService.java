package com.shopkart.service;

import com.shopkart.dto.CreateReviewRequest;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.ReviewDto;
import com.shopkart.dto.UpdateReviewRequest;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Product;
import com.shopkart.entity.Review;
import com.shopkart.entity.ReviewStatus;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.OrderItemRepository;
import com.shopkart.repository.ProductRepository;
import com.shopkart.repository.ReviewRepository;
import com.shopkart.repository.UserRepository;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewService {

    private static final EnumSet<OrderStatus> EXCLUDED_ORDER_STATUSES =
            EnumSet.of(OrderStatus.CANCELLED, OrderStatus.REFUNDED);

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderItemRepository orderItemRepository;

    public ReviewService(
            ReviewRepository reviewRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            OrderItemRepository orderItemRepository) {
        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.orderItemRepository = orderItemRepository;
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> getProductReviews(Long productId) {
        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found with id: " + productId);
        }
        return reviewRepository
                .findByProductIdAndStatusOrderByCreatedAtDesc(productId, ReviewStatus.APPROVED)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> getMyReviews(Long userId) {
        return reviewRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<ReviewDto> getAdminReviews(ReviewStatus status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 50);
        Pageable pageable = PageRequest.of(safePage - 1, safeSize);

        Page<Review> reviewPage = status != null
                ? reviewRepository.findByStatusOrderByCreatedAtDesc(status, pageable)
                : reviewRepository.findAllByOrderByCreatedAtDesc(pageable);

        return new PagedResponse<>(
                reviewPage.getContent().stream().map(this::toDto).toList(),
                reviewPage.getTotalElements(),
                safePage,
                Math.max(1, reviewPage.getTotalPages()),
                safeSize);
    }

    @Transactional
    public ReviewDto createReview(Long productId, CreateReviewRequest request) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));
        User user = userRepository.findById(request.userId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + request.userId()));

        if (reviewRepository.existsByUserIdAndProductId(user.getId(), productId)) {
            throw new DuplicateResourceException("User has already reviewed this product");
        }

        boolean verifiedPurchase = orderItemRepository.existsVerifiedPurchase(
                user.getId(), productId, EXCLUDED_ORDER_STATUSES);

        Review review = new Review();
        review.setProduct(product);
        review.setUser(user);
        review.setRating(request.rating());
        review.setTitle(request.title() != null ? request.title().trim() : null);
        review.setComment(request.comment() != null ? request.comment().trim() : null);
        review.setVerifiedPurchase(verifiedPurchase);
        review.setStatus(ReviewStatus.PENDING);

        return toDto(reviewRepository.save(review));
    }

    @Transactional
    public ReviewDto updateReview(
            Long reviewId,
            Long actorUserId,
            boolean isAdmin,
            UpdateReviewRequest request) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found with id: " + reviewId));

        if (!isAdmin && !review.getUser().getId().equals(actorUserId)) {
            throw new AccessDeniedException("You do not have permission to edit this review");
        }

        review.setRating(request.rating());
        review.setTitle(request.title() != null ? request.title().trim() : null);
        review.setComment(request.comment() != null ? request.comment().trim() : null);
        // Edits require re-moderation unless already edited by an admin keeping status
        if (!isAdmin) {
            review.setStatus(ReviewStatus.PENDING);
            review.setModerationReason(null);
            review.setModeratedBy(null);
            review.setModeratedAt(null);
        }

        return toDto(reviewRepository.save(review));
    }

    @Transactional
    public void deleteReview(Long reviewId, Long actorUserId, boolean isAdmin) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found with id: " + reviewId));

        if (!isAdmin && !review.getUser().getId().equals(actorUserId)) {
            throw new AccessDeniedException("You do not have permission to delete this review");
        }

        reviewRepository.delete(review);
    }

    @Transactional
    public ReviewDto approveReview(Long reviewId, Long adminUserId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found with id: " + reviewId));
        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;

        review.setStatus(ReviewStatus.APPROVED);
        review.setModerationReason(null);
        review.setModeratedBy(admin);
        review.setModeratedAt(Instant.now());

        return toDto(reviewRepository.save(review));
    }

    @Transactional
    public ReviewDto rejectReview(Long reviewId, Long adminUserId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Moderation reason is required when rejecting a review");
        }
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found with id: " + reviewId));
        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;

        review.setStatus(ReviewStatus.REJECTED);
        review.setModerationReason(reason.trim());
        review.setModeratedBy(admin);
        review.setModeratedAt(Instant.now());

        return toDto(reviewRepository.save(review));
    }

    private ReviewDto toDto(Review review) {
        return new ReviewDto(
                review.getId(),
                review.getProduct().getId(),
                review.getProduct().getName(),
                review.getUser().getId(),
                review.getUser().getFullName(),
                review.getRating(),
                review.getTitle(),
                review.getComment(),
                review.isVerifiedPurchase(),
                review.getStatus(),
                review.getModerationReason(),
                review.getModeratedAt(),
                review.getCreatedAt(),
                review.getUpdatedAt());
    }
}
