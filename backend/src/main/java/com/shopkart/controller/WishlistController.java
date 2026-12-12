package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.WishlistDto;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.WishlistService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/wishlist")
@Tag(name = "Wishlist", description = "Authenticated customer wishlist APIs")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    @GetMapping
    @Operation(summary = "Retrieve authenticated user's wishlist")
    public ResponseEntity<ApiResponse<WishlistDto>> getWishlist(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Wishlist retrieved successfully",
                wishlistService.getWishlist(principal.getId())));
    }

    @PostMapping("/items/{productId}")
    @Operation(summary = "Add product to authenticated user's wishlist")
    public ResponseEntity<ApiResponse<WishlistDto>> addProduct(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long productId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Product added to wishlist",
                        wishlistService.addProduct(principal.getId(), productId)));
    }

    @DeleteMapping("/items/{productId}")
    @Operation(summary = "Remove product from authenticated user's wishlist")
    public ResponseEntity<ApiResponse<WishlistDto>> removeProduct(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Product removed from wishlist",
                wishlistService.removeProduct(principal.getId(), productId)));
    }
}
