package com.shopkart.repository;

import com.shopkart.entity.PaymentTransaction;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {

    List<PaymentTransaction> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    List<PaymentTransaction> findByPaymentIdOrderByCreatedAtDesc(Long paymentId);

    boolean existsByWebhookEventId(String webhookEventId);
}
