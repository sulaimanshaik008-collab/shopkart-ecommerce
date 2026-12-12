package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CreateOrderRequest;
import com.shopkart.dto.OrderDto;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.UpdateOrderStatusRequest;
import com.shopkart.entity.OrderStatus;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/orders")
@Tag(name = "Orders", description = "Transactional order placement, history, and admin fulfillment APIs")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @Operation(summary = "Place a transactional order with server-side pricing and inventory locking")
    public ResponseEntity<ApiResponse<OrderDto>> createOrder(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody CreateOrderRequest request) {
        Long targetUserId = request.userId() != null ? request.userId() : principal.getId();
        if (!principal.isAdmin() && !targetUserId.equals(principal.getId())) {
            throw new AccessDeniedException("You cannot place an order for another user");
        }

        CreateOrderRequest resolvedRequest = new CreateOrderRequest(
                targetUserId,
                request.shippingAddressId(),
                request.shippingAddress(),
                request.paymentMethod(),
                request.items(),
                request.useCartItems(),
                request.gatewayCheckout());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Order placed successfully", orderService.createOrder(resolvedRequest)));
    }

    @GetMapping("/my")
    @Operation(summary = "Retrieve authenticated customer's order history")
    public ResponseEntity<ApiResponse<List<OrderDto>>> getMyOrders(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Order history retrieved successfully",
                orderService.getCustomerOrderHistory(principal.getId())));
    }

    @GetMapping("/user/{userId}")
    @PreAuthorize("hasRole('ADMIN') or #userId == authentication.principal.id")
    @Operation(summary = "Retrieve order history for a user (owner or Admin)")
    public ResponseEntity<ApiResponse<List<OrderDto>>> getUserOrders(@PathVariable Long userId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Order history retrieved successfully",
                orderService.getCustomerOrderHistory(userId)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve order details (owner or Admin)")
    public ResponseEntity<ApiResponse<OrderDto>> getOrder(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long id) {
        OrderDto order = orderService.getOrderById(id);
        if (!principal.isAdmin() && !order.customerId().equals(principal.getId())) {
            throw new AccessDeniedException("You do not have permission to view this order");
        }
        return ResponseEntity.ok(ApiResponse.ok("Order retrieved successfully", order));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all orders with optional status filter (Admin only)")
    public ResponseEntity<ApiResponse<PagedResponse<OrderDto>>> listAllOrders(
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int pageSize) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Orders retrieved successfully",
                orderService.getAllOrders(status, page, pageSize)));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update order status and restore stock on cancel/refund (Admin only)")
    public ResponseEntity<ApiResponse<OrderDto>> updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateOrderStatusRequest request,
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        UpdateOrderStatusRequest resolved = request.actorUserId() != null
                ? request
                : new UpdateOrderStatusRequest(request.status(), principal != null ? principal.getId() : null);
        return ResponseEntity.ok(ApiResponse.ok(
                "Order status updated successfully",
                orderService.updateOrderStatus(id, resolved)));
    }
}
