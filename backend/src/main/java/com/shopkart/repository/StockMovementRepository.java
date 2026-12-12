package com.shopkart.repository;

import com.shopkart.entity.MovementType;
import com.shopkart.entity.StockMovement;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    List<StockMovement> findByProductIdOrderByCreatedAtDesc(Long productId);

    boolean existsByReferenceTypeAndReferenceIdAndMovementTypeIn(
            String referenceType,
            Long referenceId,
            Collection<MovementType> movementTypes);
}
