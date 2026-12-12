package com.shopkart.service;

import com.shopkart.dto.AdminReviewCancellationRequest;
import com.shopkart.dto.CancellationRequestDto;
import com.shopkart.dto.CreateCancellationRequestDto;
import com.shopkart.dto.InitiateRefundRequest;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.RefundDto;
import com.shopkart.entity.CancellationRequest;
import com.shopkart.entity.CancellationStatus;
import com.shopkart.entity.MovementType;
import com.shopkart.entity.Order;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentStatus;
import com.shopkart.entity.PaymentTransactionType;
import com.shopkart.entity.RefundRecord;
import com.shopkart.entity.RefundStatus;
import com.shopkart.entity.Shipment;
import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.CancellationRequestRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.PaymentRepository;
import com.shopkart.repository.RefundRepository;
import com.shopkart.repository.ShipmentRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.service.email.EmailNotificationService;
import com.shopkart.service.gateway.PaymentGatewayProvider;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CancellationAndRefundService {

    private static final EnumSet<OrderStatus> CANCELLABLE_ORDER_STATUSES =
            EnumSet.of(OrderStatus.PENDING, OrderStatus.PROCESSING);

    private static final EnumSet<ShipmentStatus> NON_CANCELLABLE_SHIPMENT_STATUSES =
            EnumSet.of(
                    ShipmentStatus.SHIPPED,
                    ShipmentStatus.IN_TRANSIT,
                    ShipmentStatus.OUT_FOR_DELIVERY,
                    ShipmentStatus.DELIVERED,
                    ShipmentStatus.RETURNED);

    private final CancellationRequestRepository cancellationRepository;
    private final RefundRepository refundRepository;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final ShipmentRepository shipmentRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;
    private final PaymentService paymentService;
    private final PaymentGatewayProvider gatewayProvider;
    private final EmailNotificationService emailNotificationService;

    public CancellationAndRefundService(
            CancellationRequestRepository cancellationRepository,
            RefundRepository refundRepository,
            OrderRepository orderRepository,
            PaymentRepository paymentRepository,
            ShipmentRepository shipmentRepository,
            UserRepository userRepository,
            OrderService orderService,
            PaymentService paymentService,
            PaymentGatewayProvider gatewayProvider,
            EmailNotificationService emailNotificationService) {
        this.cancellationRepository = cancellationRepository;
        this.refundRepository = refundRepository;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.shipmentRepository = shipmentRepository;
        this.userRepository = userRepository;
        this.orderService = orderService;
        this.paymentService = paymentService;
        this.gatewayProvider = gatewayProvider;
        this.emailNotificationService = emailNotificationService;
    }

    @Transactional
    public CancellationRequestDto requestCancellation(
            Long orderId,
            Long userId,
            CreateCancellationRequestDto request) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if (!order.getUser().getId().equals(userId)) {
            throw new AccessDeniedException("You cannot cancel another customer's order");
        }

        ensureOrderIsCancellable(order);

        if (cancellationRepository.existsByOrderIdAndStatus(orderId, CancellationStatus.PENDING)) {
            throw new DuplicateResourceException("A cancellation request is already pending for this order");
        }

        CancellationRequest entity = new CancellationRequest();
        entity.setOrder(order);
        entity.setUser(order.getUser());
        entity.setReason(request.reason().trim());
        entity.setStatus(CancellationStatus.PENDING);

        return toCancellationDto(cancellationRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<CancellationRequestDto> getOrderCancellations(Long orderId) {
        if (!orderRepository.existsById(orderId)) {
            throw new ResourceNotFoundException("Order not found with id: " + orderId);
        }
        return cancellationRepository.findByOrderIdOrderByCreatedAtDesc(orderId).stream()
                .map(this::toCancellationDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CancellationRequestDto> getMyCancellations(Long userId) {
        return cancellationRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toCancellationDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<CancellationRequestDto> getAllCancellations(
            CancellationStatus status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 50);
        Pageable pageable = PageRequest.of(safePage - 1, safeSize);

        Page<CancellationRequest> resultPage = status != null
                ? cancellationRepository.findByStatusOrderByCreatedAtDesc(status, pageable)
                : cancellationRepository.findAllByOrderByCreatedAtDesc(pageable);

        return new PagedResponse<>(
                resultPage.getContent().stream().map(this::toCancellationDto).toList(),
                resultPage.getTotalElements(),
                safePage,
                Math.max(1, resultPage.getTotalPages()),
                safeSize);
    }

    @Transactional
    public CancellationRequestDto approveCancellation(
            Long requestId,
            Long adminUserId,
            AdminReviewCancellationRequest decision) {
        CancellationRequest cancelReq = cancellationRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Cancellation request not found with id: " + requestId));

        if (cancelReq.getStatus() != CancellationStatus.PENDING) {
            throw new BadRequestException("Cancellation request has already been reviewed");
        }

        Order order = orderRepository.findByIdForUpdate(cancelReq.getOrder().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
        ensureOrderIsCancellable(order);

        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;
        String note = decision != null && decision.adminNote() != null && !decision.adminNote().isBlank()
                ? decision.adminNote().trim()
                : "Approved by administrator";

        cancelReq.setStatus(CancellationStatus.APPROVED);
        cancelReq.setAdminNote(note);
        cancelReq.setReviewedBy(admin);
        cancelReq.setReviewedAt(Instant.now());
        CancellationRequest savedReq = cancellationRepository.save(cancelReq);

        orderService.restoreInventoryOnce(
                order,
                MovementType.ORDER_CANCELLED,
                admin,
                "Stock restored on approved cancellation request #" + savedReq.getId()
                        + " for order " + order.getOrderNumber());

        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);

        emailNotificationService.sendOrderCancellation(order, note);
        return toCancellationDto(savedReq);
    }

    @Transactional
    public CancellationRequestDto rejectCancellation(
            Long requestId,
            Long adminUserId,
            AdminReviewCancellationRequest decision) {
        CancellationRequest cancelReq = cancellationRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Cancellation request not found with id: " + requestId));

        if (cancelReq.getStatus() != CancellationStatus.PENDING) {
            throw new BadRequestException("Cancellation request has already been reviewed");
        }

        if (decision == null || decision.adminNote() == null || decision.adminNote().isBlank()) {
            throw new BadRequestException("Rejection reason is required");
        }

        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;
        cancelReq.setStatus(CancellationStatus.REJECTED);
        cancelReq.setAdminNote(decision.adminNote().trim());
        cancelReq.setReviewedBy(admin);
        cancelReq.setReviewedAt(Instant.now());

        return toCancellationDto(cancellationRepository.save(cancelReq));
    }

    @Transactional
    public RefundDto initiateRefund(Long orderId, Long adminUserId, InitiateRefundRequest request) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if (refundRepository.existsByOrderIdAndStatusIn(
                orderId, List.of(RefundStatus.INITIATED, RefundStatus.PROCESSED))) {
            throw new DuplicateResourceException("A refund has already been processed or initiated for this order");
        }

        Payment targetPayment = resolveRefundablePayment(order, request != null ? request.paymentId() : null);

        if (refundRepository.existsByPaymentIdAndStatusIn(
                targetPayment.getId(), List.of(RefundStatus.INITIATED, RefundStatus.PROCESSED))) {
            throw new DuplicateResourceException("A refund already exists for this payment");
        }

        BigDecimal refundAmount = request != null && request.amount() != null
                ? request.amount()
                : targetPayment.getAmount();

        if (refundAmount.compareTo(BigDecimal.ZERO) <= 0
                || refundAmount.compareTo(targetPayment.getAmount()) > 0) {
            throw new BadRequestException("Refund amount must be between 0.01 and " + targetPayment.getAmount());
        }

        String reason = request != null && request.reason() != null && !request.reason().isBlank()
                ? request.reason().trim()
                : "Order refund issued by administrator";

        CancellationRequest linkedCancellation = null;
        if (request != null && request.cancellationRequestId() != null) {
            linkedCancellation = cancellationRepository.findById(request.cancellationRequestId())
                    .orElseThrow(() -> new ResourceNotFoundException("Cancellation request not found"));
        }

        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;

        // Restore stock once if refunding an order not yet cancelled
        orderService.restoreInventoryOnce(
                order,
                MovementType.ORDER_REFUNDED,
                admin,
                "Stock restored on refund for order " + order.getOrderNumber());

        PaymentGatewayProvider.GatewayRefundResult gatewayResult =
                gatewayProvider.initiateRefund(targetPayment, refundAmount, reason);

        RefundRecord refund = new RefundRecord();
        refund.setOrder(order);
        refund.setPayment(targetPayment);
        refund.setCancellationRequest(linkedCancellation);
        refund.setAmount(refundAmount);
        refund.setCurrency(targetPayment.getCurrency());
        refund.setProvider(gatewayResult.provider());
        refund.setGatewayRefundId(gatewayResult.gatewayRefundId());
        refund.setRefundReference("REF-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase());
        refund.setSimulated(gatewayResult.simulated());
        refund.setReason(reason);
        refund.setInitiatedBy(admin);

        if (gatewayResult.success()) {
            refund.setStatus(RefundStatus.PROCESSED);
            refund.setProcessedAt(Instant.now());
            targetPayment.setStatus(PaymentStatus.REFUNDED);
            paymentRepository.save(targetPayment);
            order.setStatus(OrderStatus.REFUNDED);
            orderRepository.save(order);
            paymentService.recordTransaction(
                    targetPayment,
                    PaymentTransactionType.REFUND_PROCESSED,
                    null,
                    true,
                    gatewayResult.simulated(),
                    "Refund processed (" + refund.getRefundReference() + "): " + reason);
        } else {
            refund.setStatus(RefundStatus.FAILED);
            paymentService.recordTransaction(
                    targetPayment,
                    PaymentTransactionType.REFUND_FAILED,
                    null,
                    false,
                    gatewayResult.simulated(),
                    "Refund failed: " + gatewayResult.failureReason());
        }

        RefundRecord savedRefund = refundRepository.save(refund);
        emailNotificationService.sendRefundUpdate(order, savedRefund);
        return toRefundDto(savedRefund);
    }

    @Transactional(readOnly = true)
    public List<RefundDto> getOrderRefunds(Long orderId) {
        if (!orderRepository.existsById(orderId)) {
            throw new ResourceNotFoundException("Order not found with id: " + orderId);
        }
        return refundRepository.findByOrderIdOrderByCreatedAtDesc(orderId).stream()
                .map(this::toRefundDto)
                .toList();
    }

    private void ensureOrderIsCancellable(Order order) {
        if (!CANCELLABLE_ORDER_STATUSES.contains(order.getStatus())) {
            throw new BadRequestException("Order cannot be cancelled in status: " + order.getStatus());
        }
        Shipment shipment = shipmentRepository.findByOrderId(order.getId()).orElse(null);
        if (shipment != null && NON_CANCELLABLE_SHIPMENT_STATUSES.contains(shipment.getStatus())) {
            throw new BadRequestException(
                    "Order cannot be cancelled because shipment status is already " + shipment.getStatus());
        }
    }

    private Payment resolveRefundablePayment(Order order, Long requestedPaymentId) {
        List<Payment> payments = paymentRepository.findByOrderIdOrderByCreatedAtDesc(order.getId());
        if (requestedPaymentId != null) {
            return payments.stream()
                    .filter(p -> p.getId().equals(requestedPaymentId)
                            && (p.getStatus() == PaymentStatus.CAPTURED || p.getStatus() == PaymentStatus.AUTHORIZED))
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException(
                            "Specified payment is not eligible for refund (must be CAPTURED or AUTHORIZED)"));
        }
        return payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.CAPTURED || p.getStatus() == PaymentStatus.AUTHORIZED)
                .findFirst()
                .orElseThrow(() -> new BadRequestException(
                        "Order has no captured or authorized payment eligible for refund"));
    }

    private CancellationRequestDto toCancellationDto(CancellationRequest req) {
        return new CancellationRequestDto(
                req.getId(),
                req.getOrder().getId(),
                req.getOrder().getOrderNumber(),
                req.getUser().getId(),
                req.getUser().getFullName(),
                req.getUser().getEmail(),
                req.getReason(),
                req.getStatus(),
                req.getAdminNote(),
                req.getReviewedBy() != null ? req.getReviewedBy().getId() : null,
                req.getReviewedBy() != null ? req.getReviewedBy().getFullName() : null,
                req.getReviewedAt(),
                req.getCreatedAt(),
                req.getUpdatedAt());
    }

    private RefundDto toRefundDto(RefundRecord refund) {
        return new RefundDto(
                refund.getId(),
                refund.getOrder().getId(),
                refund.getOrder().getOrderNumber(),
                refund.getPayment().getId(),
                refund.getCancellationRequest() != null ? refund.getCancellationRequest().getId() : null,
                refund.getAmount(),
                refund.getCurrency(),
                refund.getProvider(),
                refund.getGatewayRefundId(),
                refund.getRefundReference(),
                refund.getStatus(),
                refund.isSimulated(),
                refund.getReason(),
                refund.getInitiatedBy() != null ? refund.getInitiatedBy().getId() : null,
                refund.getProcessedAt(),
                refund.getCreatedAt());
    }
}
