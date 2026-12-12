package com.shopkart.service.email;

import com.shopkart.config.EmailProperties;
import com.shopkart.dto.EmailNotificationDto;
import com.shopkart.entity.EmailDeliveryStatus;
import com.shopkart.entity.EmailEventType;
import com.shopkart.entity.EmailNotificationLog;
import com.shopkart.entity.Order;
import com.shopkart.entity.Payment;
import com.shopkart.entity.RefundRecord;
import com.shopkart.entity.Shipment;
import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.User;
import com.shopkart.repository.EmailNotificationLogRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.UserRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    private final EmailNotificationLogRepository notificationRepository;
    private final EmailNotificationProvider emailProvider;
    private final EmailTemplateService templateService;
    private final EmailProperties emailProperties;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;

    public EmailNotificationService(
            EmailNotificationLogRepository notificationRepository,
            EmailNotificationProvider emailProvider,
            EmailTemplateService templateService,
            EmailProperties emailProperties,
            UserRepository userRepository,
            OrderRepository orderRepository) {
        this.notificationRepository = notificationRepository;
        this.emailProvider = emailProvider;
        this.templateService = templateService;
        this.emailProperties = emailProperties;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendRegistrationWelcome(User user) {
        var content = templateService.registrationWelcome(user);
        recordAndDispatch(new EmailMessage(
                user.getId(),
                user.getEmail(),
                EmailEventType.REGISTRATION_WELCOME,
                "REG_WELCOME:" + user.getId(),
                "USER",
                user.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendOrderConfirmation(Order order) {
        var content = templateService.orderConfirmation(order);
        recordAndDispatch(new EmailMessage(
                order.getUser().getId(),
                order.getUser().getEmail(),
                EmailEventType.ORDER_CONFIRMATION,
                "ORDER_CONFIRM:" + order.getId(),
                "ORDER",
                order.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendPaymentSuccess(Order order, Payment payment) {
        var content = templateService.paymentSuccess(order, payment);
        recordAndDispatch(new EmailMessage(
                order.getUser().getId(),
                order.getUser().getEmail(),
                EmailEventType.PAYMENT_SUCCESS,
                "PAYMENT_SUCCESS:" + payment.getId(),
                "ORDER",
                order.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendPaymentFailure(Order order, Payment payment, String reason) {
        var content = templateService.paymentFailure(order, payment, reason);
        recordAndDispatch(new EmailMessage(
                order.getUser().getId(),
                order.getUser().getEmail(),
                EmailEventType.PAYMENT_FAILURE,
                "PAYMENT_FAILURE:" + payment.getId(),
                "ORDER",
                order.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendOrderCancellation(Order order, String reason) {
        var content = templateService.orderCancellation(order, reason);
        recordAndDispatch(new EmailMessage(
                order.getUser().getId(),
                order.getUser().getEmail(),
                EmailEventType.ORDER_CANCELLATION,
                "ORDER_CANCELLED:" + order.getId(),
                "ORDER",
                order.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendRefundUpdate(Order order, RefundRecord refund) {
        var content = templateService.refundUpdate(order, refund);
        recordAndDispatch(new EmailMessage(
                order.getUser().getId(),
                order.getUser().getEmail(),
                EmailEventType.REFUND_UPDATE,
                "REFUND_UPDATE:" + refund.getId() + ":" + refund.getStatus().name(),
                "ORDER",
                order.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendShipmentMilestone(Order order, Shipment shipment) {
        EmailEventType eventType;
        String headline;
        if (shipment.getStatus() == ShipmentStatus.SHIPPED) {
            eventType = EmailEventType.SHIPMENT_DISPATCHED;
            headline = "Shipment Dispatched";
        } else if (shipment.getStatus() == ShipmentStatus.OUT_FOR_DELIVERY) {
            eventType = EmailEventType.OUT_FOR_DELIVERY;
            headline = "Out for Delivery";
        } else if (shipment.getStatus() == ShipmentStatus.DELIVERED) {
            eventType = EmailEventType.ORDER_DELIVERED;
            headline = "Order Delivered";
        } else {
            return;
        }

        var content = templateService.shipmentStatusUpdate(order, shipment, headline);
        recordAndDispatch(new EmailMessage(
                order.getUser().getId(),
                order.getUser().getEmail(),
                eventType,
                "SHIPMENT:" + shipment.getId() + ":" + eventType.name(),
                "ORDER",
                order.getId(),
                content.subject(),
                content.textBody(),
                content.htmlBody()));
    }

    /**
     * Deduplicates by unique eventKey and dispatches safely without aborting the caller's business transaction.
     */
    public void recordAndDispatch(EmailMessage message) {
        try {
            if (notificationRepository.existsByEventKey(message.eventKey())) {
                log.debug("Skipping duplicate email notification eventKey={}", message.eventKey());
                return;
            }

            EmailNotificationLog entity = new EmailNotificationLog();
            if (message.userId() != null) {
                userRepository.findById(message.userId()).ifPresent(entity::setUser);
            }
            entity.setRecipientEmail(message.recipientEmail());
            entity.setEventType(message.eventType());
            entity.setEventKey(message.eventKey());
            entity.setReferenceType(message.referenceType());
            entity.setReferenceId(message.referenceId());
            entity.setSubject(message.subject());
            entity.setTextBody(message.textBody());
            entity.setHtmlBody(message.htmlBody());
            entity.setProvider("SMTP");
            entity.setDeliveryStatus(EmailDeliveryStatus.PENDING);

            if (!emailProperties.isSmtpConfigured()) {
                EmailDeliveryResult immediate = emailProvider.send(message);
                entity.setProvider(immediate.provider());
                entity.setDeliveryStatus(immediate.status());
                entity.setErrorMessage(immediate.errorMessage());
                entity.setSentAt(immediate.sentAt());
                notificationRepository.save(entity);
                return;
            }

            EmailNotificationLog saved = notificationRepository.save(entity);
            dispatchAsync(saved.getId(), message);
        } catch (Exception ex) {
            log.warn("Notification dispatch failed safely for eventKey={}: {}", message.eventKey(), ex.getMessage());
        }
    }

    @Async
    public void dispatchAsync(Long logId, EmailMessage message) {
        try {
            EmailDeliveryResult result = emailProvider.send(message);
            notificationRepository.findById(logId).ifPresent(row -> {
                row.setProvider(result.provider());
                row.setDeliveryStatus(result.status());
                row.setErrorMessage(result.errorMessage());
                row.setSentAt(result.sentAt());
                notificationRepository.save(row);
            });
        } catch (Exception ex) {
            log.warn("Async email delivery error for logId={}: {}", logId, ex.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<EmailNotificationDto> getMyNotifications(Long userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EmailNotificationDto> getOrderNotifications(Long orderId) {
        if (!orderRepository.existsById(orderId)) {
            throw new com.shopkart.exception.ResourceNotFoundException("Order not found with id: " + orderId);
        }
        return notificationRepository
                .findByReferenceTypeAndReferenceIdOrderByCreatedAtDesc("ORDER", orderId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    private EmailNotificationDto toDto(EmailNotificationLog logRow) {
        return new EmailNotificationDto(
                logRow.getId(),
                logRow.getEventType(),
                logRow.getRecipientEmail(),
                logRow.getSubject(),
                logRow.getDeliveryStatus(),
                logRow.getProvider(),
                logRow.getReferenceType(),
                logRow.getReferenceId(),
                logRow.getErrorMessage(),
                logRow.getSentAt(),
                logRow.getCreatedAt());
    }
}
