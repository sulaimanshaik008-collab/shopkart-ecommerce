package com.shopkart.service;

import com.shopkart.config.PricingProperties;
import com.shopkart.dto.CreateOrderRequest;
import com.shopkart.dto.OrderDto;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.PaymentDto;
import com.shopkart.dto.UpdateOrderStatusRequest;
import com.shopkart.entity.Address;
import com.shopkart.entity.Cart;
import com.shopkart.entity.CartItem;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.MovementType;
import com.shopkart.entity.Order;
import com.shopkart.entity.OrderItem;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentMethod;
import com.shopkart.entity.PaymentStatus;
import com.shopkart.entity.Product;
import com.shopkart.entity.ProductImage;
import com.shopkart.entity.StockMovement;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.InsufficientStockException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.AddressRepository;
import com.shopkart.repository.CartItemRepository;
import com.shopkart.repository.CartRepository;
import com.shopkart.repository.InventoryRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.PaymentRepository;
import com.shopkart.repository.ProductRepository;
import com.shopkart.repository.StockMovementRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.service.email.EmailNotificationService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.Year;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private static final List<MovementType> RESTORE_MOVEMENT_TYPES =
            List.of(MovementType.ORDER_CANCELLED, MovementType.ORDER_REFUNDED);

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final ProductRepository productRepository;
    private final InventoryRepository inventoryRepository;
    private final StockMovementRepository stockMovementRepository;
    private final PaymentRepository paymentRepository;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final PricingCalculator pricingCalculator;
    private final PricingProperties pricingProperties;
    private final PaymentService paymentService;
    private final EmailNotificationService emailNotificationService;

    public OrderService(
            OrderRepository orderRepository,
            UserRepository userRepository,
            AddressRepository addressRepository,
            ProductRepository productRepository,
            InventoryRepository inventoryRepository,
            StockMovementRepository stockMovementRepository,
            PaymentRepository paymentRepository,
            CartRepository cartRepository,
            CartItemRepository cartItemRepository,
            PricingCalculator pricingCalculator,
            PricingProperties pricingProperties,
            PaymentService paymentService,
            EmailNotificationService emailNotificationService) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.addressRepository = addressRepository;
        this.productRepository = productRepository;
        this.inventoryRepository = inventoryRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.paymentRepository = paymentRepository;
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.pricingCalculator = pricingCalculator;
        this.pricingProperties = pricingProperties;
        this.paymentService = paymentService;
        this.emailNotificationService = emailNotificationService;
    }

    @Transactional
    public OrderDto createOrder(CreateOrderRequest request) {
        User user = userRepository.findById(request.userId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + request.userId()));

        PaymentMethod paymentMethod = PaymentService.resolvePaymentMethod(request.paymentMethod());
        Map<Long, Integer> requestedQuantities = resolveOrderLines(request, user.getId());

        Address linkedAddress = null;
        if (request.shippingAddressId() != null) {
            linkedAddress = addressRepository.findById(request.shippingAddressId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Shipping address not found with id: " + request.shippingAddressId()));
            if (!linkedAddress.getUser().getId().equals(user.getId())) {
                throw new BadRequestException("Shipping address does not belong to user");
            }
        }

        Order order = new Order();
        order.setOrderNumber(generateOrderNumber());
        order.setUser(user);
        order.setShippingAddress(linkedAddress);

        CreateOrderRequest.ShippingAddressRequest addr = request.shippingAddress();
        order.setShippingRecipientName(addr.recipientName().trim());
        order.setShippingPhone(addr.phone().trim());
        order.setShippingStreet(addr.street().trim());
        order.setShippingCity(addr.city().trim());
        order.setShippingState(addr.state().trim());
        order.setShippingPostalCode(addr.postalCode().trim());
        order.setShippingCountry(addr.country().trim());
        order.setStatus(OrderStatus.PENDING);
        order.setEstimatedDelivery("Estimated in 3-5 business days");

        // Lock inventory rows in deterministic ascending productId order to avoid deadlocks.
        List<Long> sortedProductIds = requestedQuantities.keySet().stream()
                .sorted()
                .toList();

        BigDecimal subtotal = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();
        List<StockMovement> pendingMovements = new ArrayList<>();

        for (Long productId : sortedProductIds) {
            int qty = requestedQuantities.get(productId);
            Product product = productRepository.findById(productId)
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));
            if (!product.isActive()) {
                throw new BadRequestException("Product is not available for purchase: " + product.getName());
            }

            Inventory inventory = inventoryRepository.findByProductIdForUpdate(productId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Inventory record missing for product: " + product.getName()));

            if (inventory.getQuantityOnHand() < qty) {
                throw new InsufficientStockException(
                        "Insufficient stock for " + product.getName()
                                + ". Requested: " + qty
                                + ", Available: " + inventory.getQuantityOnHand());
            }

            int updatedStock = inventory.getQuantityOnHand() - qty;
            inventory.setQuantityOnHand(updatedStock);
            inventoryRepository.save(inventory);

            BigDecimal lineTotal = product.getPrice().multiply(BigDecimal.valueOf(qty));
            subtotal = subtotal.add(lineTotal);

            OrderItem orderItem = new OrderItem();
            orderItem.setOrder(order);
            orderItem.setProduct(product);
            orderItem.setProductName(product.getName());
            orderItem.setSku(product.getSku());
            orderItem.setProductImageUrl(product.getImages().stream()
                    .findFirst()
                    .map(ProductImage::getImageUrl)
                    .orElse(null));
            orderItem.setUnitPrice(product.getPrice());
            orderItem.setQuantity(qty);
            orderItem.setLineTotal(lineTotal);
            orderItems.add(orderItem);

            StockMovement movement = new StockMovement();
            movement.setProduct(product);
            movement.setMovementType(MovementType.ORDER_PLACED);
            movement.setQuantityDelta(-qty);
            movement.setBalanceAfter(updatedStock);
            movement.setReferenceType("ORDER");
            movement.setNote("Stock deducted for order " + order.getOrderNumber());
            movement.setCreatedBy(user);
            pendingMovements.add(movement);
        }

        PricingCalculator.PricingBreakdown breakdown = pricingCalculator.calculate(subtotal);
        order.setSubtotal(breakdown.subtotal());
        order.setShippingFee(breakdown.shippingFee());
        order.setTaxAmount(breakdown.taxAmount());
        order.setTotalAmount(breakdown.total());
        order.setItems(orderItems);

        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setPaymentMethod(paymentMethod);
        boolean deferredGateway = Boolean.TRUE.equals(request.gatewayCheckout()) && paymentMethod != PaymentMethod.COD;
        payment.setProvider(deferredGateway
                ? "SANDBOX_RAZORPAY"
                : PaymentService.resolveProvider(paymentMethod, null));
        payment.setProviderReference(deferredGateway
                ? null
                : "demo_pay_" + UUID.randomUUID().toString().substring(0, 12));
        payment.setAmount(breakdown.total());
        payment.setCurrency(pricingProperties.getCurrency());
        if (paymentMethod == PaymentMethod.COD || deferredGateway) {
            payment.setStatus(PaymentStatus.PENDING);
        } else {
            payment.setStatus(PaymentStatus.CAPTURED);
            payment.setPaidAt(Instant.now());
        }
        order.setPayments(List.of(payment));

        Order savedOrder = orderRepository.save(order);

        for (StockMovement movement : pendingMovements) {
            movement.setReferenceId(savedOrder.getId());
            stockMovementRepository.save(movement);
        }

        if (Boolean.TRUE.equals(request.useCartItems())) {
            cartRepository.findByUserIdWithItems(user.getId()).ifPresent(cart -> {
                List<CartItem> toRemove = new ArrayList<>(cart.getItems());
                cart.getItems().clear();
                cartItemRepository.deleteAll(toRemove);
            });
        }

        emailNotificationService.sendOrderConfirmation(savedOrder);
        return toDto(savedOrder);
    }

    @Transactional(readOnly = true)
    public OrderDto getOrderById(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        return toDto(order);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getCustomerOrderHistory(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User not found with id: " + userId);
        }
        return orderRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<OrderDto> getAllOrders(OrderStatus status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 50);
        Pageable pageable = PageRequest.of(safePage - 1, safeSize);

        Page<Order> orderPage = status != null
                ? orderRepository.findByStatusOrderByCreatedAtDesc(status, pageable)
                : orderRepository.findAllByOrderByCreatedAtDesc(pageable);

        List<OrderDto> items = orderPage.getContent().stream()
                .map(this::toDto)
                .toList();

        return new PagedResponse<>(
                items,
                orderPage.getTotalElements(),
                safePage,
                Math.max(1, orderPage.getTotalPages()),
                safeSize);
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        OrderStatus currentStatus = order.getStatus();
        OrderStatus nextStatus = request.status();

        if (currentStatus == OrderStatus.REFUNDED) {
            throw new BadRequestException("Refunded order status cannot be modified");
        }

        if (currentStatus == OrderStatus.CANCELLED) {
            if (nextStatus == OrderStatus.CANCELLED) {
                throw new BadRequestException("Order is already cancelled");
            }
            if (nextStatus != OrderStatus.REFUNDED) {
                throw new BadRequestException("Cancelled order cannot transition to " + nextStatus);
            }
            // Transitioning CANCELLED -> REFUNDED: stock was already restored on cancellation.
            order.setStatus(OrderStatus.REFUNDED);
            markOrderPaymentsRefunded(order.getId());
            return toDto(orderRepository.save(order));
        }

        if (currentStatus == nextStatus) {
            return toDto(order);
        }

        if (currentStatus == OrderStatus.DELIVERED && nextStatus != OrderStatus.REFUNDED) {
            throw new BadRequestException("Delivered order can only transition to REFUNDED");
        }

        boolean restoringInventory = nextStatus == OrderStatus.CANCELLED || nextStatus == OrderStatus.REFUNDED;
        if (restoringInventory) {
            MovementType movementType = nextStatus == OrderStatus.CANCELLED
                    ? MovementType.ORDER_CANCELLED
                    : MovementType.ORDER_REFUNDED;
            User actor = request.actorUserId() != null
                    ? userRepository.findById(request.actorUserId()).orElse(null)
                    : null;
            restoreInventoryOnce(order, movementType, actor,
                    "Stock restored on order " + order.getOrderNumber() + " -> " + nextStatus);
            markOrderPaymentsRefunded(order.getId());
        }

        order.setStatus(nextStatus);
        return toDto(orderRepository.save(order));
    }

    /**
     * Restores inventory quantities for an order at most once across cancellations and refunds.
     */
    @Transactional
    public void restoreInventoryOnce(Order order, MovementType movementType, User actor, String note) {
        boolean alreadyRestored = stockMovementRepository
                .existsByReferenceTypeAndReferenceIdAndMovementTypeIn(
                        "ORDER", order.getId(), RESTORE_MOVEMENT_TYPES);
        if (alreadyRestored) {
            return;
        }

        List<OrderItem> sortedItems = order.getItems().stream()
                .sorted(Comparator.comparing(item -> item.getProduct().getId()))
                .toList();

        for (OrderItem item : sortedItems) {
            Long productId = item.getProduct().getId();
            Inventory inventory = inventoryRepository.findByProductIdForUpdate(productId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Inventory record missing for product id: " + productId));

            int restoredBalance = inventory.getQuantityOnHand() + item.getQuantity();
            inventory.setQuantityOnHand(restoredBalance);
            inventoryRepository.save(inventory);

            StockMovement restoreMovement = new StockMovement();
            restoreMovement.setProduct(item.getProduct());
            restoreMovement.setMovementType(movementType);
            restoreMovement.setQuantityDelta(item.getQuantity());
            restoreMovement.setBalanceAfter(restoredBalance);
            restoreMovement.setReferenceType("ORDER");
            restoreMovement.setReferenceId(order.getId());
            restoreMovement.setNote(note);
            restoreMovement.setCreatedBy(actor);
            stockMovementRepository.save(restoreMovement);
        }
    }

    private void markOrderPaymentsRefunded(Long orderId) {
        List<Payment> payments = paymentRepository.findByOrderIdOrderByCreatedAtDesc(orderId);
        for (Payment p : payments) {
            if (p.getStatus() == PaymentStatus.CAPTURED || p.getStatus() == PaymentStatus.AUTHORIZED) {
                p.setStatus(PaymentStatus.REFUNDED);
                paymentRepository.save(p);
            }
        }
    }

    private Map<Long, Integer> resolveOrderLines(CreateOrderRequest request, Long userId) {
        Map<Long, Integer> quantities = new LinkedHashMap<>();

        if (Boolean.TRUE.equals(request.useCartItems())) {
            Cart cart = cartRepository.findByUserIdWithItems(userId)
                    .orElseThrow(() -> new BadRequestException("Cart is empty"));
            if (cart.getItems().isEmpty()) {
                throw new BadRequestException("Cart is empty");
            }
            for (CartItem ci : cart.getItems()) {
                quantities.merge(ci.getProduct().getId(), ci.getQuantity(), Integer::sum);
            }
            return quantities;
        }

        if (request.items() == null || request.items().isEmpty()) {
            throw new BadRequestException("Order must contain at least one item");
        }
        for (CreateOrderRequest.OrderLineRequest line : request.items()) {
            quantities.merge(line.productId(), line.quantity(), Integer::sum);
        }
        return quantities;
    }

    private String generateOrderNumber() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        return "SK-" + Year.now().getValue() + "-" + suffix;
    }

    private OrderDto toDto(Order order) {
        OrderDto.ShippingAddressDto addr = new OrderDto.ShippingAddressDto(
                order.getShippingAddress() != null ? order.getShippingAddress().getId() : null,
                order.getShippingRecipientName(),
                order.getShippingPhone(),
                order.getShippingStreet(),
                order.getShippingCity(),
                order.getShippingState(),
                order.getShippingPostalCode(),
                order.getShippingCountry());

        List<OrderDto.OrderItemDto> itemDtos = order.getItems().stream()
                .map(i -> new OrderDto.OrderItemDto(
                        i.getId(),
                        i.getProduct().getId(),
                        i.getProductName(),
                        i.getSku(),
                        i.getProductImageUrl(),
                        i.getUnitPrice(),
                        i.getQuantity(),
                        i.getLineTotal()))
                .toList();

        List<PaymentDto> paymentDtos = paymentRepository.findByOrderIdOrderByCreatedAtDesc(order.getId())
                .stream()
                .map(paymentService::toDto)
                .toList();

        return new OrderDto(
                order.getId(),
                order.getOrderNumber(),
                order.getUser().getId(),
                order.getUser().getFullName(),
                order.getUser().getEmail(),
                addr,
                itemDtos,
                paymentDtos,
                order.getSubtotal(),
                order.getShippingFee(),
                order.getTaxAmount(),
                order.getTotalAmount(),
                order.getStatus(),
                order.getEstimatedDelivery(),
                order.getCreatedAt(),
                order.getUpdatedAt());
    }
}
