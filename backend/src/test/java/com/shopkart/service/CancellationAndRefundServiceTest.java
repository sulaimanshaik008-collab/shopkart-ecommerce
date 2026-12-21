package com.shopkart.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.shopkart.dto.AdminReviewCancellationRequest;
import com.shopkart.dto.CancellationRequestDto;
import com.shopkart.dto.CreateCancellationRequestDto;
import com.shopkart.dto.InitiateRefundRequest;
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
import com.shopkart.repository.CancellationRequestRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.PaymentRepository;
import com.shopkart.repository.RefundRepository;
import com.shopkart.repository.ShipmentRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.service.email.EmailNotificationService;
import com.shopkart.service.gateway.PaymentGatewayProvider;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

@ExtendWith(MockitoExtension.class)
class CancellationAndRefundServiceTest {

    @Mock
    private CancellationRequestRepository cancellationRepository;
    @Mock
    private RefundRepository refundRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private ShipmentRepository shipmentRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private OrderService orderService;
    @Mock
    private PaymentService paymentService;
    @Mock
    private PaymentGatewayProvider gatewayProvider;
    @Mock
    private EmailNotificationService emailNotificationService;

    private CancellationAndRefundService service;

    @BeforeEach
    void setUp() {
        service = new CancellationAndRefundService(
                cancellationRepository,
                refundRepository,
                orderRepository,
                paymentRepository,
                shipmentRepository,
                userRepository,
                orderService,
                paymentService,
                gatewayProvider,
                emailNotificationService);
    }

    private User makeUser(Long id, String name) {
        User user = new User();
        user.setId(id);
        user.setFullName(name);
        user.setEmail(name.toLowerCase().replace(" ", "") + "@example.com");
        return user;
    }

    private Order makeOrder(Long id, User owner, OrderStatus status) {
        Order order = new Order();
        order.setId(id);
        order.setUser(owner);
        order.setOrderNumber("ORD-2026-00" + id);
        order.setStatus(status);
        return order;
    }

    @Test
    void enforcesOwnershipPostShipmentBlockAndDuplicatePendingCancellationRules() {
        User customer = makeUser(2L, "Aarav Mehta");
        Order order = makeOrder(10L, customer, OrderStatus.PROCESSING);

        when(orderRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(order));

        // Another user cannot request cancellation
        assertThrows(AccessDeniedException.class, () ->
                service.requestCancellation(10L, 999L, new CreateCancellationRequestDto("Ordered wrong item")));

        // Post-shipment dispatch blocks customer cancellation
        Shipment dispatched = new Shipment();
        dispatched.setStatus(ShipmentStatus.SHIPPED);
        when(shipmentRepository.findByOrderId(10L)).thenReturn(Optional.of(dispatched));
        assertThrows(BadRequestException.class, () ->
                service.requestCancellation(10L, 2L, new CreateCancellationRequestDto("Need to cancel")));

        // Duplicate pending request blocked even before shipment
        when(shipmentRepository.findByOrderId(10L)).thenReturn(Optional.empty());
        when(cancellationRepository.existsByOrderIdAndStatus(10L, CancellationStatus.PENDING)).thenReturn(true);
        assertThrows(DuplicateResourceException.class, () ->
                service.requestCancellation(10L, 2L, new CreateCancellationRequestDto("Changed my mind")));
    }

    @Test
    void approvesCancellationRestoresStockAndRequiresReasonForRejection() {
        User customer = makeUser(2L, "Aarav Mehta");
        User admin = makeUser(1L, "ShopKart Admin");
        Order order = makeOrder(12L, customer, OrderStatus.PENDING);

        CancellationRequest pending = new CancellationRequest();
        pending.setId(70L);
        pending.setOrder(order);
        pending.setUser(customer);
        pending.setReason("Ordered duplicate quantity");
        pending.setStatus(CancellationStatus.PENDING);

        when(cancellationRepository.findById(70L)).thenReturn(Optional.of(pending));
        when(orderRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(order));
        when(shipmentRepository.findByOrderId(12L)).thenReturn(Optional.empty());
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(cancellationRepository.save(any(CancellationRequest.class))).thenAnswer(inv -> inv.getArgument(0));

        CancellationRequestDto approved = service.approveCancellation(
                70L, 1L, new AdminReviewCancellationRequest("Approved before dispatch"));

        assertEquals(CancellationStatus.APPROVED, approved.status());
        assertEquals(OrderStatus.CANCELLED, order.getStatus());
        verify(orderService).restoreInventoryOnce(
                eq(order), eq(MovementType.ORDER_CANCELLED), eq(admin), any(String.class));
        verify(emailNotificationService).sendOrderCancellation(order, "Approved before dispatch");

        // Blank note on rejection fails cleanly
        CancellationRequest secondReq = new CancellationRequest();
        secondReq.setId(71L);
        secondReq.setOrder(order);
        secondReq.setUser(customer);
        secondReq.setStatus(CancellationStatus.PENDING);
        when(cancellationRepository.findById(71L)).thenReturn(Optional.of(secondReq));

        assertThrows(BadRequestException.class, () ->
                service.rejectCancellation(71L, 1L, new AdminReviewCancellationRequest("   ")));
    }

    @Test
    void initiatesRefundProcessesGatewayAndGuardsDuplicatesAndAmountBounds() {
        User customer = makeUser(2L, "Aarav Mehta");
        User admin = makeUser(1L, "ShopKart Admin");
        Order order = makeOrder(30L, customer, OrderStatus.DELIVERED);

        Payment payment = new Payment();
        payment.setId(500L);
        payment.setOrder(order);
        payment.setAmount(new BigDecimal("1999.00"));
        payment.setCurrency("INR");
        payment.setStatus(PaymentStatus.CAPTURED);

        when(orderRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(order));
        when(refundRepository.existsByOrderIdAndStatusIn(30L, List.of(RefundStatus.INITIATED, RefundStatus.PROCESSED)))
                .thenReturn(false, false, true);
        when(paymentRepository.findByOrderIdOrderByCreatedAtDesc(30L)).thenReturn(List.of(payment));
        when(refundRepository.existsByPaymentIdAndStatusIn(500L, List.of(RefundStatus.INITIATED, RefundStatus.PROCESSED)))
                .thenReturn(false);

        // Exceeding captured payment amount is rejected
        assertThrows(BadRequestException.class, () ->
                service.initiateRefund(30L, 1L, new InitiateRefundRequest(
                        500L, null, new BigDecimal("2500.00"), "Over-refund attempt")));

        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(gatewayProvider.initiateRefund(payment, new BigDecimal("1999.00"), "Damaged on arrival"))
                .thenReturn(new PaymentGatewayProvider.GatewayRefundResult(
                        true, "RAZORPAY_SANDBOX", "rfnd_sim_123", true, null));
        when(refundRepository.save(any(RefundRecord.class))).thenAnswer(inv -> {
            RefundRecord r = inv.getArgument(0);
            r.setId(888L);
            return r;
        });

        RefundDto dto = service.initiateRefund(
                30L, 1L, new InitiateRefundRequest(500L, null, null, "Damaged on arrival"));

        assertEquals(RefundStatus.PROCESSED, dto.status());
        assertEquals(PaymentStatus.REFUNDED, payment.getStatus());
        assertEquals(OrderStatus.REFUNDED, order.getStatus());
        verify(paymentService).recordTransaction(
                eq(payment), eq(PaymentTransactionType.REFUND_PROCESSED), eq(null), eq(true), eq(true), any(String.class));
        verify(emailNotificationService).sendRefundUpdate(eq(order), any(RefundRecord.class));

        // Duplicate refund request rejected
        assertThrows(DuplicateResourceException.class, () ->
                service.initiateRefund(30L, 1L, new InitiateRefundRequest(500L, null, null, "Duplicate")));
    }
}
