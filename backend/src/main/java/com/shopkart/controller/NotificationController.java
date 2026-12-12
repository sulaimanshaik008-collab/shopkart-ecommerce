package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.EmailNotificationDto;
import com.shopkart.dto.OrderDto;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.OrderService;
import com.shopkart.service.email.EmailNotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notifications", description = "Customer transactional email delivery status and logs")
public class NotificationController {

    private final EmailNotificationService notificationService;
    private final OrderService orderService;

    public NotificationController(
            EmailNotificationService notificationService,
            OrderService orderService) {
        this.notificationService = notificationService;
        this.orderService = orderService;
    }

    @GetMapping("/my")
    @Operation(summary = "Retrieve notification logs for the authenticated user")
    public ResponseEntity<ApiResponse<List<EmailNotificationDto>>> getMyNotifications(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Notifications retrieved successfully",
                notificationService.getMyNotifications(principal.getId())));
    }

    @GetMapping("/order/{orderId}")
    @Operation(summary = "Retrieve notification logs for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<List<EmailNotificationDto>>> getOrderNotifications(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId) {
        OrderDto order = orderService.getOrderById(orderId);
        if (!principal.isAdmin() && !order.customerId().equals(principal.getId())) {
            throw new AccessDeniedException("You do not have permission to view notifications for this order");
        }
        return ResponseEntity.ok(ApiResponse.ok(
                "Order notifications retrieved successfully",
                notificationService.getOrderNotifications(orderId)));
    }
}
