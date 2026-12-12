package com.shopkart.repository;

import com.shopkart.entity.RefundRecord;
import com.shopkart.entity.RefundStatus;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefundRepository extends JpaRepository<RefundRecord, Long> {

    List<RefundRecord> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    boolean existsByOrderIdAndStatusIn(Long orderId, Collection<RefundStatus> statuses);

    boolean existsByPaymentIdAndStatusIn(Long paymentId, Collection<RefundStatus> statuses);
}
