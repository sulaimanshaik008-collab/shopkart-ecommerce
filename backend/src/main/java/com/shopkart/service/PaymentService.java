package com.shopkart.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopkart.config.PricingProperties;
import com.shopkart.dto.CreatePaymentRequest;
import com.shopkart.dto.GatewayOrderRequest;
import com.shopkart.dto.GatewayOrderResponse;
import com.shopkart.dto.PaymentDto;
import com.shopkart.dto.PaymentTransactionDto;
import com.shopkart.dto.RecordPaymentFailureRequest;
import com.shopkart.dto.VerifyGatewayPaymentRequest;
import com.shopkart.entity.Order;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentMethod;
import com.shopkart.entity.PaymentStatus;
import com.shopkart.entity.PaymentTransaction;
import com.shopkart.entity.PaymentTransactionType;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.PaymentRepository;
import com.shopkart.repository.PaymentTransactionRepository;
import com.shopkart.service.email.EmailNotificationService;
import com.shopkart.service.gateway.PaymentGatewayProvider;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final PaymentTransactionRepository transactionRepository;
    private final OrderRepository orderRepository;
    private final PricingProperties pricingProperties;
    private final PaymentGatewayProvider gatewayProvider;
    private final EmailNotificationService emailNotificationService;
    private final ObjectMapper objectMapper;

    public PaymentService(
            PaymentRepository paymentRepository,
            PaymentTransactionRepository transactionRepository,
            OrderRepository orderRepository,
            PricingProperties pricingProperties,
            PaymentGatewayProvider gatewayProvider,
            EmailNotificationService emailNotificationService,
            ObjectMapper objectMapper) {
        this.paymentRepository = paymentRepository;
        this.transactionRepository = transactionRepository;
        this.orderRepository = orderRepository;
        this.pricingProperties = pricingProperties;
        this.gatewayProvider = gatewayProvider;
        this.emailNotificationService = emailNotificationService;
        this.objectMapper = objectMapper;
    }

    /**
     * Maps both canonical DB enums (CARD, UPI, COD, NET_BANKING) and Phase 1
     * frontend demo aliases (CARD_DEMO, UPI_DEMO, COD_DEMO).
     */
    public static PaymentMethod resolvePaymentMethod(String rawMethod) {
        if (rawMethod == null || rawMethod.isBlank()) {
            throw new BadRequestException("Payment method is required");
        }
        return switch (rawMethod.trim().toUpperCase(Locale.ROOT)) {
            case "CARD", "CARD_DEMO" -> PaymentMethod.CARD;
            case "UPI", "UPI_DEMO" -> PaymentMethod.UPI;
            case "COD", "COD_DEMO" -> PaymentMethod.COD;
            case "NET_BANKING" -> PaymentMethod.NET_BANKING;
            default -> throw new BadRequestException("Unsupported payment method: " + rawMethod);
        };
    }

    @Transactional
    public PaymentDto createDemoPayment(CreatePaymentRequest request) {
        Order order = orderRepository.findById(request.orderId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + request.orderId()));

        PaymentMethod method = resolvePaymentMethod(request.paymentMethod());
        PaymentStatus status = request.status() != null
                ? request.status()
                : (method == PaymentMethod.COD ? PaymentStatus.PENDING : PaymentStatus.CAPTURED);

        if (request.amount() != null && request.amount().compareTo(order.getTotalAmount()) != 0) {
            throw new BadRequestException("Payment amount must match order total: " + order.getTotalAmount());
        }

        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setPaymentMethod(method);
        payment.setProvider(resolveProvider(method, request.provider()));
        payment.setProviderReference("demo_pay_" + UUID.randomUUID().toString().substring(0, 12));
        payment.setAmount(order.getTotalAmount());
        payment.setCurrency(pricingProperties.getCurrency());
        payment.setStatus(status);
        if (status == PaymentStatus.CAPTURED) {
            payment.setPaidAt(Instant.now());
        }

        Payment saved = paymentRepository.save(payment);
        recordTransaction(
                saved,
                status == PaymentStatus.CAPTURED
                        ? PaymentTransactionType.PAYMENT_CAPTURED
                        : PaymentTransactionType.ORDER_CREATED,
                null,
                status == PaymentStatus.CAPTURED,
                isSimulatedProvider(saved.getProvider()),
                "Legacy/demo payment recorded with status " + status);
        return toDto(saved);
    }

    @Transactional
    public GatewayOrderResponse createGatewayOrder(GatewayOrderRequest request) {
        return createOrRetryGatewayOrder(request, false);
    }

    @Transactional
    public GatewayOrderResponse retryGatewayPayment(GatewayOrderRequest request) {
        return createOrRetryGatewayOrder(request, true);
    }

    private GatewayOrderResponse createOrRetryGatewayOrder(GatewayOrderRequest request, boolean isRetry) {
        Order order = orderRepository.findByIdForUpdate(request.orderId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + request.orderId()));

        if (order.getStatus() == OrderStatus.CANCELLED
                || order.getStatus() == OrderStatus.REFUNDED
                || order.getStatus() == OrderStatus.DELIVERED) {
            throw new BadRequestException("Payments cannot be initiated for " + order.getStatus() + " orders");
        }

        if (paymentRepository.existsByOrderIdAndStatus(order.getId(), PaymentStatus.CAPTURED)) {
            throw new DuplicateResourceException("Order is already paid");
        }

        List<Payment> existingPayments = paymentRepository.findByOrderIdOrderByCreatedAtDesc(order.getId());
        PaymentMethod method = request.paymentMethod() != null && !request.paymentMethod().isBlank()
                ? resolvePaymentMethod(request.paymentMethod())
                : existingPayments.stream().findFirst().map(Payment::getPaymentMethod).orElse(PaymentMethod.CARD);

        if (method == PaymentMethod.COD) {
            throw new BadRequestException("Cash on Delivery orders do not use online payment gateway sessions");
        }

        // Reuse an active PENDING gateway session unless caller is retrying after failure
        Payment targetPayment = null;
        if (!isRetry) {
            targetPayment = existingPayments.stream()
                    .filter(p -> p.getStatus() == PaymentStatus.PENDING)
                    .findFirst()
                    .orElse(null);

            if (targetPayment != null
                    && targetPayment.getGatewayOrderId() != null
                    && !targetPayment.getGatewayOrderId().isBlank()) {
                long amountInPaise = targetPayment.getAmount().multiply(BigDecimal.valueOf(100)).longValueExact();
                return new GatewayOrderResponse(
                        targetPayment.getId(),
                        order.getId(),
                        order.getOrderNumber(),
                        targetPayment.getProvider(),
                        gatewayProvider.isLiveMode() ? "" : "rzp_test_sandbox",
                        targetPayment.getGatewayOrderId(),
                        targetPayment.getPaymentSessionId(),
                        amountInPaise,
                        targetPayment.getAmount(),
                        targetPayment.getCurrency(),
                        !gatewayProvider.isLiveMode(),
                        targetPayment.getStatus());
            }
        } else {
            // Supersede stale pending sessions cleanly before creating a retry attempt
            for (Payment p : existingPayments) {
                if (p.getStatus() == PaymentStatus.PENDING) {
                    p.setStatus(PaymentStatus.FAILED);
                    p.setFailureReason("Superseded by payment retry");
                    paymentRepository.save(p);
                }
            }
        }

        PaymentGatewayProvider.GatewayOrderCreation created = gatewayProvider.createOrder(order, method);

        Payment payment = targetPayment != null ? targetPayment : new Payment();
        payment.setOrder(order);
        payment.setPaymentMethod(method);
        payment.setProvider(created.provider());
        payment.setProviderReference(created.gatewayOrderId());
        payment.setGatewayOrderId(created.gatewayOrderId());
        payment.setPaymentSessionId(created.paymentSessionId());
        payment.setAmount(order.getTotalAmount());
        payment.setCurrency(pricingProperties.getCurrency());
        payment.setStatus(PaymentStatus.PENDING);
        payment.setFailureReason(null);

        Payment saved = paymentRepository.save(payment);
        recordTransaction(
                saved,
                PaymentTransactionType.ORDER_CREATED,
                null,
                false,
                created.sandboxMode(),
                isRetry ? "Gateway retry session created" : "Gateway checkout session created");

        return new GatewayOrderResponse(
                saved.getId(),
                order.getId(),
                order.getOrderNumber(),
                created.provider(),
                created.keyId(),
                created.gatewayOrderId(),
                created.paymentSessionId(),
                created.amountInPaise(),
                saved.getAmount(),
                saved.getCurrency(),
                created.sandboxMode(),
                saved.getStatus());
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public PaymentDto verifyGatewayPayment(VerifyGatewayPaymentRequest request) {
        Order order = orderRepository.findByIdForUpdate(request.orderId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + request.orderId()));

        Payment payment = resolvePaymentForVerification(order, request.paymentId(), request.gatewayOrderId());

        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            if (request.gatewayPaymentId().trim().equals(payment.getGatewayPaymentId())) {
                return toDto(payment);
            }
            throw new DuplicateResourceException("Order already has a captured payment");
        }

        if (paymentRepository.existsByOrderIdAndStatus(order.getId(), PaymentStatus.CAPTURED)) {
            throw new DuplicateResourceException("Order is already paid");
        }

        if (!request.gatewayOrderId().trim().equals(payment.getGatewayOrderId())) {
            throw new BadRequestException("Gateway order ID does not match payment session");
        }

        if (!pricingProperties.getCurrency().equalsIgnoreCase(payment.getCurrency())
                || payment.getAmount().compareTo(order.getTotalAmount()) != 0) {
            throw new BadRequestException("Payment amount or currency mismatch against order total");
        }

        boolean verified = gatewayProvider.verifyPaymentSignature(
                request.gatewayOrderId(),
                request.gatewayPaymentId(),
                request.gatewaySignature());

        boolean simulated = isSimulatedProvider(payment.getProvider());
        if (!verified) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setGatewayPaymentId(request.gatewayPaymentId().trim());
            payment.setFailureReason("HMAC signature verification failed");
            Payment failed = paymentRepository.save(payment);
            recordTransaction(
                    failed,
                    PaymentTransactionType.PAYMENT_FAILED,
                    null,
                    false,
                    simulated,
                    "Signature verification failed");
            emailNotificationService.sendPaymentFailure(order, failed, "Signature verification failed");
            throw new BadRequestException("Payment signature verification failed");
        }

        payment.setGatewayPaymentId(request.gatewayPaymentId().trim());
        payment.setProviderReference(request.gatewayPaymentId().trim());
        payment.setStatus(PaymentStatus.CAPTURED);
        payment.setFailureReason(null);
        payment.setPaidAt(Instant.now());
        Payment captured = paymentRepository.save(payment);

        if (order.getStatus() == OrderStatus.PENDING) {
            order.setStatus(OrderStatus.PROCESSING);
            orderRepository.save(order);
        }

        recordTransaction(
                captured,
                PaymentTransactionType.PAYMENT_CAPTURED,
                null,
                true,
                simulated,
                "Payment verified and captured via HMAC signature");
        emailNotificationService.sendPaymentSuccess(order, captured);

        return toDto(captured);
    }

    @Transactional
    public PaymentDto completeSandboxPayment(Long orderId, Long paymentId, String gatewayOrderId) {
        if (gatewayProvider.isLiveMode()) {
            throw new BadRequestException("Sandbox completion is disabled when live gateway credentials are active");
        }
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        Payment payment = resolvePaymentForVerification(order, paymentId, gatewayOrderId);
        String resolvedGatewayOrderId = payment.getGatewayOrderId() != null
                ? payment.getGatewayOrderId()
                : gatewayOrderId;
        if (resolvedGatewayOrderId == null || resolvedGatewayOrderId.isBlank()) {
            throw new BadRequestException("Initialize a gateway session before completing sandbox payment");
        }
        String gatewayPaymentId = "pay_sbx_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
        String signature = gatewayProvider.generateSandboxSignature(resolvedGatewayOrderId, gatewayPaymentId);

        return verifyGatewayPayment(new VerifyGatewayPaymentRequest(
                orderId,
                payment.getId(),
                resolvedGatewayOrderId,
                gatewayPaymentId,
                signature));
    }

    @Transactional
    public PaymentDto recordPaymentFailure(RecordPaymentFailureRequest request) {
        Order order = orderRepository.findByIdForUpdate(request.orderId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + request.orderId()));

        Payment payment = resolvePaymentForVerification(order, request.paymentId(), request.gatewayOrderId());
        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            throw new BadRequestException("Captured payment cannot be marked failed");
        }

        String reason = request.reason() != null && !request.reason().isBlank()
                ? request.reason().trim()
                : "Payment declined or cancelled by customer";
        payment.setStatus(PaymentStatus.FAILED);
        payment.setFailureReason(reason);
        Payment failed = paymentRepository.save(payment);

        recordTransaction(
                failed,
                PaymentTransactionType.PAYMENT_FAILED,
                null,
                false,
                isSimulatedProvider(failed.getProvider()),
                reason);
        emailNotificationService.sendPaymentFailure(order, failed, reason);

        return toDto(failed);
    }

    @Transactional
    public String processRazorpayWebhook(String rawPayload, String signatureHeader, String eventIdHeader) {
        if (!gatewayProvider.verifyWebhookSignature(rawPayload, signatureHeader)) {
            throw new BadRequestException("Invalid webhook signature");
        }

        try {
            JsonNode root = objectMapper.readTree(rawPayload);
            String eventType = root.path("event").asText("");
            JsonNode paymentEntity = root.path("payload").path("payment").path("entity");
            String gatewayOrderId = paymentEntity.path("order_id").asText("");
            String gatewayPaymentId = paymentEntity.path("id").asText("");
            long amountPaise = paymentEntity.path("amount").asLong(-1);
            String currency = paymentEntity.path("currency").asText("INR");

            String resolvedEventId = eventIdHeader != null && !eventIdHeader.isBlank()
                    ? eventIdHeader.trim()
                    : root.path("event_id").asText(eventType + ":" + gatewayOrderId + ":" + gatewayPaymentId);

            if (transactionRepository.existsByWebhookEventId(resolvedEventId)) {
                return "Duplicate webhook event ignored idempotently";
            }

            if (gatewayOrderId.isBlank()) {
                throw new BadRequestException("Webhook payload missing gateway order_id");
            }

            Payment payment = paymentRepository.findByGatewayOrderId(gatewayOrderId)
                    .orElseThrow(() -> new ResourceNotFoundException("Payment not found for gatewayOrderId: " + gatewayOrderId));
            Order order = orderRepository.findByIdForUpdate(payment.getOrder().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

            if (amountPaise > 0) {
                long expectedPaise = order.getTotalAmount().multiply(BigDecimal.valueOf(100)).longValueExact();
                if (amountPaise != expectedPaise || !pricingProperties.getCurrency().equalsIgnoreCase(currency)) {
                    throw new BadRequestException("Webhook payment amount or currency mismatch");
                }
            }

            boolean simulated = isSimulatedProvider(payment.getProvider());
            if ("payment.captured".equalsIgnoreCase(eventType)) {
                if (payment.getStatus() != PaymentStatus.CAPTURED && payment.getStatus() != PaymentStatus.REFUNDED) {
                    payment.setGatewayPaymentId(gatewayPaymentId);
                    payment.setProviderReference(gatewayPaymentId);
                    payment.setStatus(PaymentStatus.CAPTURED);
                    payment.setPaidAt(Instant.now());
                    paymentRepository.save(payment);
                    if (order.getStatus() == OrderStatus.PENDING) {
                        order.setStatus(OrderStatus.PROCESSING);
                        orderRepository.save(order);
                    }
                    emailNotificationService.sendPaymentSuccess(order, payment);
                }
            } else if ("payment.failed".equalsIgnoreCase(eventType)) {
                if (payment.getStatus() != PaymentStatus.CAPTURED) {
                    String errDesc = paymentEntity.path("error_description").asText("Gateway webhook reported failure");
                    payment.setStatus(PaymentStatus.FAILED);
                    payment.setFailureReason(errDesc);
                    paymentRepository.save(payment);
                    emailNotificationService.sendPaymentFailure(order, payment, errDesc);
                }
            }

            recordTransaction(
                    payment,
                    PaymentTransactionType.WEBHOOK_RECEIVED,
                    resolvedEventId,
                    true,
                    simulated,
                    "Processed webhook event: " + eventType);

            return "Webhook processed: " + eventType;
        } catch (BadRequestException | ResourceNotFoundException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadRequestException("Malformed webhook payload");
        }
    }

    @Transactional(readOnly = true)
    public PaymentDto getPaymentById(Long id) {
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + id));
        return toDto(payment);
    }

    @Transactional(readOnly = true)
    public List<PaymentDto> getPaymentsByOrderId(Long orderId) {
        if (!orderRepository.existsById(orderId)) {
            throw new ResourceNotFoundException("Order not found with id: " + orderId);
        }
        return paymentRepository.findByOrderIdOrderByCreatedAtDesc(orderId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentTransactionDto> getTransactionsByOrderId(Long orderId) {
        if (!orderRepository.existsById(orderId)) {
            throw new ResourceNotFoundException("Order not found with id: " + orderId);
        }
        return transactionRepository.findByOrderIdOrderByCreatedAtDesc(orderId).stream()
                .map(this::toTransactionDto)
                .toList();
    }

    public void recordTransaction(
            Payment payment,
            PaymentTransactionType type,
            String webhookEventId,
            boolean signatureVerified,
            boolean simulated,
            String details) {
        PaymentTransaction tx = new PaymentTransaction();
        tx.setPayment(payment);
        tx.setOrder(payment.getOrder());
        tx.setTransactionType(type);
        tx.setGatewayProvider(payment.getProvider());
        tx.setGatewayOrderId(payment.getGatewayOrderId());
        tx.setGatewayPaymentId(payment.getGatewayPaymentId());
        tx.setWebhookEventId(webhookEventId);
        tx.setAmount(payment.getAmount());
        tx.setCurrency(payment.getCurrency());
        tx.setStatus(payment.getStatus().name());
        tx.setSignatureVerified(signatureVerified);
        tx.setSimulated(simulated);
        tx.setDetails(details);
        transactionRepository.save(tx);
    }

    private Payment resolvePaymentForVerification(Order order, Long paymentId, String gatewayOrderId) {
        if (paymentId != null) {
            Payment byId = paymentRepository.findById(paymentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + paymentId));
            if (!byId.getOrder().getId().equals(order.getId())) {
                throw new BadRequestException("Payment does not belong to order " + order.getOrderNumber());
            }
            return byId;
        }
        if (gatewayOrderId != null && !gatewayOrderId.isBlank()) {
            Payment byGateway = paymentRepository.findByGatewayOrderId(gatewayOrderId.trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Payment session not found"));
            if (!byGateway.getOrder().getId().equals(order.getId())) {
                throw new BadRequestException("Gateway order does not belong to order " + order.getOrderNumber());
            }
            return byGateway;
        }
        return paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(order.getId())
                .orElseThrow(() -> new ResourceNotFoundException("No payment record found for order " + order.getId()));
    }

    public static boolean isSimulatedProvider(String provider) {
        if (provider == null) return true;
        return provider.startsWith("SANDBOX")
                || provider.startsWith("DEMO")
                || provider.equals("SIMULATED_GATEWAY")
                || provider.equals("OFFLINE_COD");
    }

    public static String resolveProvider(PaymentMethod method, String customProvider) {
        if (customProvider != null && !customProvider.isBlank()) {
            return customProvider.trim();
        }
        return method == PaymentMethod.COD ? "OFFLINE_COD" : "DEMO_GATEWAY";
    }

    public PaymentDto toDto(Payment payment) {
        return new PaymentDto(
                payment.getId(),
                payment.getOrder().getId(),
                payment.getPaymentMethod(),
                payment.getProvider(),
                payment.getProviderReference(),
                payment.getGatewayOrderId(),
                payment.getGatewayPaymentId(),
                payment.getPaymentSessionId(),
                payment.getAmount(),
                payment.getCurrency(),
                payment.getStatus(),
                payment.getFailureReason(),
                isSimulatedProvider(payment.getProvider()),
                payment.getPaidAt(),
                payment.getCreatedAt());
    }

    private PaymentTransactionDto toTransactionDto(PaymentTransaction tx) {
        return new PaymentTransactionDto(
                tx.getId(),
                tx.getPayment().getId(),
                tx.getOrder().getId(),
                tx.getTransactionType(),
                tx.getGatewayProvider(),
                tx.getGatewayOrderId(),
                tx.getGatewayPaymentId(),
                tx.getWebhookEventId(),
                tx.getAmount(),
                tx.getCurrency(),
                tx.getStatus(),
                tx.isSignatureVerified(),
                tx.isSimulated(),
                tx.getDetails(),
                tx.getCreatedAt());
    }
}
