package com.shopkart.repository;

import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    Optional<Payment> findFirstByOrderIdOrderByCreatedAtDesc(Long orderId);

    Optional<Payment> findByGatewayOrderId(String gatewayOrderId);

    boolean existsByOrderIdAndStatus(Long orderId, PaymentStatus status);
}
