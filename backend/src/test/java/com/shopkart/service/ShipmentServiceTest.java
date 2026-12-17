package com.shopkart.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.shopkart.dto.CreateShipmentRequest;
import com.shopkart.dto.ShipmentDto;
import com.shopkart.dto.UpdateShipmentStatusRequest;
import com.shopkart.entity.Order;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Shipment;
import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.TrackingMode;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.ShipmentRepository;
import com.shopkart.repository.ShipmentStatusHistoryRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.service.email.EmailNotificationService;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ShipmentServiceTest {

    @Mock
    private ShipmentRepository shipmentRepository;
    @Mock
    private ShipmentStatusHistoryRepository historyRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private EmailNotificationService emailNotificationService;

    private ShipmentService shipmentService;

    @BeforeEach
    void setUp() {
        shipmentService = new ShipmentService(
                shipmentRepository,
                historyRepository,
                orderRepository,
                userRepository,
                emailNotificationService);
    }

    private Order sampleOrder(Long id, OrderStatus status) {
        Order order = new Order();
        order.setId(id);
        order.setOrderNumber("ORD-2026-000" + id);
        order.setStatus(status);
        return order;
    }

    private User adminUser() {
        User admin = new User();
        admin.setId(1L);
        admin.setFullName("ShopKart Admin");
        return admin;
    }

    @Test
    void createShipmentInitializesManualTrackingAndRejectsCancelledOrDuplicateOrders() {
        Order pendingOrder = sampleOrder(10L, OrderStatus.PENDING);
        when(orderRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(pendingOrder));
        when(shipmentRepository.existsByOrderId(10L)).thenReturn(false);
        when(userRepository.findById(1L)).thenReturn(Optional.of(adminUser()));
        when(shipmentRepository.save(any(Shipment.class))).thenAnswer(inv -> {
            Shipment s = inv.getArgument(0);
            s.setId(99L);
            return s;
        });
        when(historyRepository.findByShipmentIdOrderByCreatedAtAscIdAsc(99L)).thenReturn(List.of());

        ShipmentDto created = shipmentService.createShipment(
                1L,
                new CreateShipmentRequest(10L, "BlueDart", "BD-12345", LocalDate.of(2026, 12, 20), "Bengaluru Hub", null));

        assertEquals(TrackingMode.MANUAL_ADMIN, created.trackingMode());
        assertEquals(ShipmentStatus.PROCESSING, created.status());
        assertEquals(OrderStatus.PROCESSING, pendingOrder.getStatus());

        Order cancelledOrder = sampleOrder(11L, OrderStatus.CANCELLED);
        when(orderRepository.findByIdForUpdate(11L)).thenReturn(Optional.of(cancelledOrder));
        assertThrows(BadRequestException.class, () ->
                shipmentService.createShipment(1L, new CreateShipmentRequest(11L, "Delhivery", "DL-1", null, null, null)));

        when(shipmentRepository.existsByOrderId(10L)).thenReturn(true);
        assertThrows(DuplicateResourceException.class, () ->
                shipmentService.createShipment(1L, new CreateShipmentRequest(10L, "BlueDart", "BD-999", null, null, null)));
    }

    @Test
    void validatesTransitionsSyncsOrderStatusAndBlocksInvalidJumpsOrTerminalState() {
        Order order = sampleOrder(20L, OrderStatus.PROCESSING);
        Shipment shipment = new Shipment();
        shipment.setId(55L);
        shipment.setOrder(order);
        shipment.setCarrierName("BlueDart");
        shipment.setTrackingNumber("BD-777");
        shipment.setTrackingMode(TrackingMode.MANUAL_ADMIN);
        shipment.setStatus(ShipmentStatus.PROCESSING);

        when(shipmentRepository.findById(55L)).thenReturn(Optional.of(shipment));
        when(orderRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(order));

        // Direct jump PROCESSING -> DELIVERED is invalid
        assertThrows(BadRequestException.class, () ->
                shipmentService.updateShipmentStatus(55L, 1L, new UpdateShipmentStatusRequest(
                        ShipmentStatus.DELIVERED, null, null, null, null, null)));

        when(userRepository.findById(1L)).thenReturn(Optional.of(adminUser()));
        when(shipmentRepository.save(any(Shipment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByShipmentIdOrderByCreatedAtAscIdAsc(55L)).thenReturn(List.of());

        ShipmentDto packed = shipmentService.updateShipmentStatus(55L, 1L, new UpdateShipmentStatusRequest(
                ShipmentStatus.PACKED, null, null, null, "Warehouse A", "Packed cleanly"));
        assertEquals(ShipmentStatus.PACKED, packed.status());

        ShipmentDto shipped = shipmentService.updateShipmentStatus(55L, 1L, new UpdateShipmentStatusRequest(
                ShipmentStatus.SHIPPED, null, null, null, "Transit Hub", "Dispatched"));
        assertEquals(ShipmentStatus.SHIPPED, shipped.status());
        assertEquals(OrderStatus.SHIPPED, order.getStatus());
        assertNotNull(shipment.getShippedAt());

        ShipmentDto delivered = shipmentService.updateShipmentStatus(55L, 1L, new UpdateShipmentStatusRequest(
                ShipmentStatus.DELIVERED, null, null, null, "Doorstep", "Signed"));
        assertEquals(ShipmentStatus.DELIVERED, delivered.status());
        assertEquals(OrderStatus.DELIVERED, order.getStatus());
        assertNotNull(shipment.getDeliveredAt());
        verify(emailNotificationService, org.mockito.Mockito.times(3)).sendShipmentMilestone(order, shipment);

        shipment.setStatus(ShipmentStatus.RETURNED);
        assertThrows(BadRequestException.class, () ->
                shipmentService.updateShipmentStatus(55L, 1L, new UpdateShipmentStatusRequest(
                        ShipmentStatus.DELIVERED, null, null, null, null, null)));
    }
}
