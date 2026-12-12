package com.shopkart.repository;

import com.shopkart.entity.CancellationRequest;
import com.shopkart.entity.CancellationStatus;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CancellationRequestRepository extends JpaRepository<CancellationRequest, Long> {

    List<CancellationRequest> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    List<CancellationRequest> findByUserIdOrderByCreatedAtDesc(Long userId);

    Page<CancellationRequest> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<CancellationRequest> findByStatusOrderByCreatedAtDesc(CancellationStatus status, Pageable pageable);

    boolean existsByOrderIdAndStatus(Long orderId, CancellationStatus status);

    long countByStatus(CancellationStatus status);
}
