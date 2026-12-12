package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.OrderDto;
import com.shopkart.dto.ShipmentDto;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.OrderService;
import com.shopkart.service.ShipmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/orders/{orderId}/shipment")
@Tag(name = "Shipments", description = "Customer shipment tracking lookup")
public class ShipmentController {

    private final ShipmentService shipmentService;
    private final OrderService orderService;

    public ShipmentController(ShipmentService shipmentService, OrderService orderService) {
        this.shipmentService = shipmentService;
        this.orderService = orderService;
    }

    @GetMapping
    @Operation(summary = "Retrieve manual shipment tracking details for an order (owner or Admin)")
    public ResponseEntity<ApiResponse<ShipmentDto>> getOrderShipment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long orderId) {
        OrderDto order = orderService.getOrderById(orderId);
        if (!principal.isAdmin() && !order.customerId().equals(principal.getId())) {
            throw new AccessDeniedException("You do not have permission to view tracking for this order");
        }
        ShipmentDto shipment = shipmentService.getShipmentByOrderId(orderId);
        String msg = shipment != null ? "Shipment retrieved successfully" : "No shipment assigned yet";
        return ResponseEntity.ok(ApiResponse.ok(msg, shipment));
    }
}
