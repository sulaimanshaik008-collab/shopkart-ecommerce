package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CartDto;
import com.shopkart.dto.CartItemRequest;
import com.shopkart.dto.UpdateCartQuantityRequest;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.CartService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/cart")
@Tag(name = "Cart", description = "Authenticated customer shopping cart APIs")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    @Operation(summary = "Retrieve authenticated user's cart with server-calculated totals")
    public ResponseEntity<ApiResponse<CartDto>> getCart(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Cart retrieved successfully",
                cartService.getCart(principal.getId())));
    }

    @PostMapping("/items")
    @Operation(summary = "Add product to authenticated user's cart")
    public ResponseEntity<ApiResponse<CartDto>> addToCart(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody CartItemRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Item added to cart",
                cartService.addToCart(principal.getId(), request)));
    }

    @PutMapping("/items/{productId}")
    @Operation(summary = "Update item quantity in authenticated user's cart")
    public ResponseEntity<ApiResponse<CartDto>> updateQuantity(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long productId,
            @Valid @RequestBody UpdateCartQuantityRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Cart item quantity updated",
                cartService.updateQuantity(principal.getId(), productId, request.quantity())));
    }

    @DeleteMapping("/items/{productId}")
    @Operation(summary = "Remove product from authenticated user's cart")
    public ResponseEntity<ApiResponse<CartDto>> removeCartItem(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Item removed from cart",
                cartService.removeCartItem(principal.getId(), productId)));
    }
}
