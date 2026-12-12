package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.InventoryDto;
import com.shopkart.dto.StockMovementDto;
import com.shopkart.dto.UpdateStockRequest;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.InventoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/inventory")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Inventory", description = "Admin stock tracking and stock adjustment APIs")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping("/product/{productId}")
    @Operation(summary = "Retrieve stock information for a product")
    public ResponseEntity<ApiResponse<InventoryDto>> getProductInventory(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Inventory retrieved successfully",
                inventoryService.getInventoryByProductId(productId)));
    }

    @GetMapping("/low-stock")
    @Operation(summary = "Retrieve low-stock and out-of-stock products")
    public ResponseEntity<ApiResponse<List<InventoryDto>>> getLowStockProducts() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Low-stock inventory retrieved successfully",
                inventoryService.getLowStockProducts()));
    }

    @GetMapping("/product/{productId}/movements")
    @Operation(summary = "Retrieve stock movement audit history for a product")
    public ResponseEntity<ApiResponse<List<StockMovementDto>>> getStockMovements(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Stock movements retrieved successfully",
                inventoryService.getStockMovements(productId)));
    }

    @PutMapping("/product/{productId}")
    @Operation(summary = "Adjust stock level and record movement (Admin only)")
    public ResponseEntity<ApiResponse<InventoryDto>> updateStock(
            @PathVariable Long productId,
            @Valid @RequestBody UpdateStockRequest request,
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        UpdateStockRequest resolvedRequest = request.adminUserId() != null
                ? request
                : new UpdateStockRequest(
                        request.quantityOnHand(),
                        request.lowStockThreshold(),
                        request.note(),
                        principal != null ? principal.getId() : null);
        return ResponseEntity.ok(ApiResponse.ok(
                "Inventory updated successfully",
                inventoryService.updateStock(productId, resolvedRequest)));
    }
}
