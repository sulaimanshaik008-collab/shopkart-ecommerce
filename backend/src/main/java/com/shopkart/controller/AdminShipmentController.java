package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.CreateShipmentRequest;
import com.shopkart.dto.ShipmentDto;
import com.shopkart.dto.UpdateShipmentStatusRequest;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.ShipmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/shipments")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Shipments", description = "Manual shipment creation and carrier tracking updates (Admin only)")
public class AdminShipmentController {

    private final ShipmentService shipmentService;

    public AdminShipmentController(ShipmentService shipmentService) {
        this.shipmentService = shipmentService;
    }

    @GetMapping
    @Operation(summary = "List all shipments (Admin only)")
    public ResponseEntity<ApiResponse<List<ShipmentDto>>> listShipments() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Shipments retrieved successfully",
                shipmentService.listAllShipments()));
    }

    @PostMapping
    @Operation(summary = "Create a manual shipment record for an order (Admin only)")
    public ResponseEntity<ApiResponse<ShipmentDto>> createShipment(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody CreateShipmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Shipment created successfully",
                        shipmentService.createShipment(principal != null ? principal.getId() : null, request)));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update manual shipment status and append timeline event (Admin only)")
    public ResponseEntity<ApiResponse<ShipmentDto>> updateShipmentStatus(
            @PathVariable Long id,
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody UpdateShipmentStatusRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Shipment status updated",
                shipmentService.updateShipmentStatus(id, principal != null ? principal.getId() : null, request)));
    }
}
