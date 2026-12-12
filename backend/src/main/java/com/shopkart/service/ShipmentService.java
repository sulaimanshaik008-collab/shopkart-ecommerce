package com.shopkart.service;

import com.shopkart.dto.CreateShipmentRequest;
import com.shopkart.dto.ShipmentDto;
import com.shopkart.dto.ShipmentHistoryDto;
import com.shopkart.dto.UpdateShipmentStatusRequest;
import com.shopkart.entity.Order;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Shipment;
import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.ShipmentStatusHistory;
import com.shopkart.entity.TrackingMode;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.ShipmentRepository;
import com.shopkart.repository.ShipmentStatusHistoryRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.service.email.EmailNotificationService;
import java.time.Instant;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ShipmentService {

    private static final Map<ShipmentStatus, EnumSet<ShipmentStatus>> ALLOWED_TRANSITIONS =
            buildAllowedTransitions();

    private static Map<ShipmentStatus, EnumSet<ShipmentStatus>> buildAllowedTransitions() {
        Map<ShipmentStatus, EnumSet<ShipmentStatus>> map = new EnumMap<>(ShipmentStatus.class);
        map.put(ShipmentStatus.PROCESSING, EnumSet.of(
                ShipmentStatus.PROCESSING, ShipmentStatus.PACKED, ShipmentStatus.SHIPPED));
        map.put(ShipmentStatus.PACKED, EnumSet.of(
                ShipmentStatus.PACKED, ShipmentStatus.SHIPPED));
        map.put(ShipmentStatus.SHIPPED, EnumSet.of(
                ShipmentStatus.SHIPPED, ShipmentStatus.IN_TRANSIT, ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.DELIVERED, ShipmentStatus.DELIVERY_FAILED, ShipmentStatus.RETURNED));
        map.put(ShipmentStatus.IN_TRANSIT, EnumSet.of(
                ShipmentStatus.IN_TRANSIT, ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.DELIVERED, ShipmentStatus.DELIVERY_FAILED, ShipmentStatus.RETURNED));
        map.put(ShipmentStatus.OUT_FOR_DELIVERY, EnumSet.of(
                ShipmentStatus.OUT_FOR_DELIVERY, ShipmentStatus.DELIVERED,
                ShipmentStatus.DELIVERY_FAILED, ShipmentStatus.RETURNED));
        map.put(ShipmentStatus.DELIVERY_FAILED, EnumSet.of(
                ShipmentStatus.DELIVERY_FAILED, ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.DELIVERED, ShipmentStatus.RETURNED));
        map.put(ShipmentStatus.DELIVERED, EnumSet.of(
                ShipmentStatus.DELIVERED, ShipmentStatus.RETURNED));
        map.put(ShipmentStatus.RETURNED, EnumSet.noneOf(ShipmentStatus.class));
        return map;
    }

    private final ShipmentRepository shipmentRepository;
    private final ShipmentStatusHistoryRepository historyRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final EmailNotificationService emailNotificationService;

    public ShipmentService(
            ShipmentRepository shipmentRepository,
            ShipmentStatusHistoryRepository historyRepository,
            OrderRepository orderRepository,
            UserRepository userRepository,
            EmailNotificationService emailNotificationService) {
        this.shipmentRepository = shipmentRepository;
        this.historyRepository = historyRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.emailNotificationService = emailNotificationService;
    }

    @Transactional
    public ShipmentDto createShipment(Long adminUserId, CreateShipmentRequest request) {
        Order order = orderRepository.findByIdForUpdate(request.orderId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + request.orderId()));

        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.REFUNDED) {
            throw new BadRequestException("Cannot create a shipment for a " + order.getStatus() + " order");
        }

        if (shipmentRepository.existsByOrderId(order.getId())) {
            throw new DuplicateResourceException("A shipment already exists for order " + order.getOrderNumber());
        }

        Shipment shipment = new Shipment();
        shipment.setOrder(order);
        shipment.setCarrierName(request.carrierName().trim());
        shipment.setTrackingNumber(request.trackingNumber().trim());
        shipment.setTrackingMode(TrackingMode.MANUAL_ADMIN);
        shipment.setStatus(ShipmentStatus.PROCESSING);
        shipment.setEstimatedDeliveryDate(request.estimatedDeliveryDate());
        shipment.setNotes(request.notes() != null ? request.notes().trim() : null);

        if (request.estimatedDeliveryDate() != null) {
            order.setEstimatedDelivery(request.estimatedDeliveryDate().toString());
        }
        if (order.getStatus() == OrderStatus.PENDING) {
            order.setStatus(OrderStatus.PROCESSING);
        }
        orderRepository.save(order);

        Shipment saved = shipmentRepository.save(shipment);
        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;
        appendHistory(
                saved,
                ShipmentStatus.PROCESSING,
                request.location(),
                request.notes() != null && !request.notes().isBlank()
                        ? request.notes().trim()
                        : "Shipment created by administrator (manual tracking)",
                admin);

        return toDto(saved);
    }

    @Transactional
    public ShipmentDto updateShipmentStatus(Long shipmentId, Long adminUserId, UpdateShipmentStatusRequest request) {
        Shipment shipment = shipmentRepository.findById(shipmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Shipment not found with id: " + shipmentId));

        Order order = orderRepository.findByIdForUpdate(shipment.getOrder().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.REFUNDED) {
            throw new BadRequestException("Cannot update shipment for a " + order.getStatus() + " order");
        }

        if (request.carrierName() != null && !request.carrierName().isBlank()) {
            shipment.setCarrierName(request.carrierName().trim());
        }
        if (request.trackingNumber() != null && !request.trackingNumber().isBlank()) {
            shipment.setTrackingNumber(request.trackingNumber().trim());
        }
        if (request.estimatedDeliveryDate() != null) {
            shipment.setEstimatedDeliveryDate(request.estimatedDeliveryDate());
            order.setEstimatedDelivery(request.estimatedDeliveryDate().toString());
        }

        ShipmentStatus currentStatus = shipment.getStatus();
        ShipmentStatus nextStatus = request.status();
        validateTransition(currentStatus, nextStatus);
        shipment.setStatus(nextStatus);
        if ((nextStatus == ShipmentStatus.SHIPPED
                || nextStatus == ShipmentStatus.IN_TRANSIT
                || nextStatus == ShipmentStatus.OUT_FOR_DELIVERY)
                && shipment.getShippedAt() == null) {
            shipment.setShippedAt(Instant.now());
        }
        if (nextStatus == ShipmentStatus.DELIVERED && shipment.getDeliveredAt() == null) {
            shipment.setDeliveredAt(Instant.now());
        }

        syncOrderStatusFromShipment(order, nextStatus);
        orderRepository.save(order);
        Shipment saved = shipmentRepository.save(shipment);

        User admin = adminUserId != null ? userRepository.findById(adminUserId).orElse(null) : null;
        appendHistory(
                saved,
                nextStatus,
                request.location(),
                request.note() != null && !request.note().isBlank()
                        ? request.note().trim()
                        : "Status updated to " + nextStatus.name(),
                admin);

        emailNotificationService.sendShipmentMilestone(order, saved);
        return toDto(saved);
    }

    private void validateTransition(ShipmentStatus current, ShipmentStatus next) {
        if (current == ShipmentStatus.RETURNED) {
            throw new BadRequestException("Returned shipment is in a terminal state and cannot transition to " + next);
        }
        EnumSet<ShipmentStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(current, EnumSet.noneOf(ShipmentStatus.class));
        if (!allowed.contains(next)) {
            throw new BadRequestException("Invalid shipment status transition from " + current + " to " + next);
        }
    }

    @Transactional(readOnly = true)
    public ShipmentDto getShipmentByOrderId(Long orderId) {
        if (!orderRepository.existsById(orderId)) {
            throw new ResourceNotFoundException("Order not found with id: " + orderId);
        }
        return shipmentRepository.findByOrderId(orderId)
                .map(this::toDto)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<ShipmentDto> listAllShipments() {
        return shipmentRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toDto)
                .toList();
    }

    private void syncOrderStatusFromShipment(Order order, ShipmentStatus shipmentStatus) {
        switch (shipmentStatus) {
            case PROCESSING, PACKED -> {
                if (order.getStatus() == OrderStatus.PENDING) {
                    order.setStatus(OrderStatus.PROCESSING);
                }
            }
            case SHIPPED, IN_TRANSIT, OUT_FOR_DELIVERY -> {
                if (order.getStatus() == OrderStatus.PENDING || order.getStatus() == OrderStatus.PROCESSING) {
                    order.setStatus(OrderStatus.SHIPPED);
                }
            }
            case DELIVERED -> order.setStatus(OrderStatus.DELIVERED);
            case DELIVERY_FAILED, RETURNED -> {
                // Keep order status traceable without overwriting DELIVERED unexpectedly
            }
        }
    }

    private void appendHistory(
            Shipment shipment,
            ShipmentStatus status,
            String location,
            String note,
            User admin) {
        ShipmentStatusHistory row = new ShipmentStatusHistory();
        row.setShipment(shipment);
        row.setStatus(status);
        row.setLocation(location != null && !location.isBlank() ? location.trim() : null);
        row.setNote(note);
        row.setUpdatedBy(admin);
        historyRepository.save(row);
    }

    private ShipmentDto toDto(Shipment shipment) {
        List<ShipmentHistoryDto> historyDtos = historyRepository
                .findByShipmentIdOrderByCreatedAtAscIdAsc(shipment.getId())
                .stream()
                .map(h -> new ShipmentHistoryDto(
                        h.getId(),
                        h.getStatus(),
                        h.getLocation(),
                        h.getNote(),
                        h.getUpdatedBy() != null ? h.getUpdatedBy().getFullName() : null,
                        h.getCreatedAt()))
                .toList();

        return new ShipmentDto(
                shipment.getId(),
                shipment.getOrder().getId(),
                shipment.getOrder().getOrderNumber(),
                shipment.getCarrierName(),
                shipment.getTrackingNumber(),
                shipment.getTrackingMode(),
                shipment.getStatus(),
                shipment.getShippedAt(),
                shipment.getEstimatedDeliveryDate(),
                shipment.getDeliveredAt(),
                shipment.getNotes(),
                shipment.getCreatedAt(),
                shipment.getUpdatedAt(),
                historyDtos);
    }
}
