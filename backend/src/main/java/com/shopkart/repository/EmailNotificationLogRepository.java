package com.shopkart.repository;

import com.shopkart.entity.EmailNotificationLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailNotificationLogRepository extends JpaRepository<EmailNotificationLog, Long> {

    boolean existsByEventKey(String eventKey);

    List<EmailNotificationLog> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<EmailNotificationLog> findByReferenceTypeAndReferenceIdOrderByCreatedAtDesc(
            String referenceType, Long referenceId);
}
