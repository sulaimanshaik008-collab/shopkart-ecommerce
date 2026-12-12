package com.shopkart.service;

import com.shopkart.dto.InventoryDto;
import com.shopkart.dto.StockMovementDto;
import com.shopkart.dto.UpdateStockRequest;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.MovementType;
import com.shopkart.entity.StockMovement;
import com.shopkart.entity.User;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.InventoryRepository;
import com.shopkart.repository.StockMovementRepository;
import com.shopkart.repository.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {

    private final InventoryRepository inventoryRepository;
    private final StockMovementRepository stockMovementRepository;
    private final UserRepository userRepository;

    public InventoryService(
            InventoryRepository inventoryRepository,
            StockMovementRepository stockMovementRepository,
            UserRepository userRepository) {
        this.inventoryRepository = inventoryRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.userRepository = userRepository;
    }

    public static String resolveStockStatus(int quantityOnHand, int threshold) {
        if (quantityOnHand <= 0) {
            return "OUT_OF_STOCK";
        }
        if (quantityOnHand <= threshold) {
            return "LOW_STOCK";
        }
        return "IN_STOCK";
    }

    @Transactional(readOnly = true)
    public InventoryDto getInventoryByProductId(Long productId) {
        Inventory inventory = inventoryRepository.findByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found for product id: " + productId));
        return toDto(inventory);
    }

    @Transactional(readOnly = true)
    public List<InventoryDto> getLowStockProducts() {
        return inventoryRepository.findLowStockInventories().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<StockMovementDto> getStockMovements(Long productId) {
        if (inventoryRepository.findByProductId(productId).isEmpty()) {
            throw new ResourceNotFoundException("Inventory not found for product id: " + productId);
        }
        return stockMovementRepository.findByProductIdOrderByCreatedAtDesc(productId).stream()
                .map(this::toMovementDto)
                .toList();
    }

    @Transactional
    public InventoryDto updateStock(Long productId, UpdateStockRequest request) {
        Inventory inventory = inventoryRepository.findByProductIdForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found for product id: " + productId));

        int previousQty = inventory.getQuantityOnHand();
        int nextQty = request.quantityOnHand();
        int delta = nextQty - previousQty;

        inventory.setQuantityOnHand(nextQty);
        if (request.lowStockThreshold() != null) {
            inventory.setLowStockThreshold(request.lowStockThreshold());
        }
        Inventory saved = inventoryRepository.save(inventory);

        if (delta != 0) {
            User actor = null;
            if (request.adminUserId() != null) {
                actor = userRepository.findById(request.adminUserId()).orElse(null);
            }
            StockMovement movement = new StockMovement();
            movement.setProduct(inventory.getProduct());
            movement.setMovementType(delta > 0 ? MovementType.RESTOCK : MovementType.MANUAL_ADJUSTMENT);
            movement.setQuantityDelta(delta);
            movement.setBalanceAfter(nextQty);
            movement.setReferenceType("ADMIN_ADJUSTMENT");
            movement.setNote(request.note() != null ? request.note().trim() : "Manual stock adjustment");
            movement.setCreatedBy(actor);
            stockMovementRepository.save(movement);
        }

        return toDto(saved);
    }

    private InventoryDto toDto(Inventory inventory) {
        return new InventoryDto(
                inventory.getId(),
                inventory.getProduct().getId(),
                inventory.getProduct().getName(),
                inventory.getProduct().getSku(),
                inventory.getQuantityOnHand(),
                inventory.getReservedQuantity(),
                inventory.getLowStockThreshold(),
                resolveStockStatus(inventory.getQuantityOnHand(), inventory.getLowStockThreshold()),
                inventory.getUpdatedAt());
    }

    private StockMovementDto toMovementDto(StockMovement movement) {
        return new StockMovementDto(
                movement.getId(),
                movement.getProduct().getId(),
                movement.getMovementType(),
                movement.getQuantityDelta(),
                movement.getBalanceAfter(),
                movement.getReferenceType(),
                movement.getReferenceId(),
                movement.getNote(),
                movement.getCreatedBy() != null ? movement.getCreatedBy().getId() : null,
                movement.getCreatedAt());
    }
}
