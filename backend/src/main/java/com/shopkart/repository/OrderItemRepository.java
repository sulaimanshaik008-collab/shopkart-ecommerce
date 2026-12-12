package com.shopkart.repository;

import com.shopkart.entity.OrderItem;
import com.shopkart.entity.OrderStatus;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    List<OrderItem> findByOrderId(Long orderId);

    @Query("""
            SELECT COUNT(oi) > 0 FROM OrderItem oi
            WHERE oi.order.user.id = :userId
              AND oi.product.id = :productId
              AND oi.order.status NOT IN :excludedStatuses
            """)
    boolean existsVerifiedPurchase(
            @Param("userId") Long userId,
            @Param("productId") Long productId,
            @Param("excludedStatuses") Collection<OrderStatus> excludedStatuses);
}
