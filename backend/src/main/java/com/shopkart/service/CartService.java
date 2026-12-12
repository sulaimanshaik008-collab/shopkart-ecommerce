package com.shopkart.service;

import com.shopkart.dto.CartDto;
import com.shopkart.dto.CartItemDto;
import com.shopkart.dto.CartItemRequest;
import com.shopkart.entity.Cart;
import com.shopkart.entity.CartItem;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.Product;
import com.shopkart.entity.ProductImage;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.InsufficientStockException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.CartItemRepository;
import com.shopkart.repository.CartRepository;
import com.shopkart.repository.InventoryRepository;
import com.shopkart.repository.ProductRepository;
import com.shopkart.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final InventoryRepository inventoryRepository;
    private final PricingCalculator pricingCalculator;

    public CartService(
            CartRepository cartRepository,
            CartItemRepository cartItemRepository,
            UserRepository userRepository,
            ProductRepository productRepository,
            InventoryRepository inventoryRepository,
            PricingCalculator pricingCalculator) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.inventoryRepository = inventoryRepository;
        this.pricingCalculator = pricingCalculator;
    }

    @Transactional
    public CartDto getCart(Long userId) {
        Cart cart = getOrCreateCart(userId);
        return toDto(cart);
    }

    @Transactional
    public CartDto addToCart(Long userId, CartItemRequest request) {
        Cart cart = getOrCreateCart(userId);
        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + request.productId()));

        if (!product.isActive()) {
            throw new BadRequestException("Product is no longer active: " + product.getName());
        }

        int available = getAvailableStock(product.getId());
        CartItem existing = cartItemRepository.findByCartIdAndProductId(cart.getId(), product.getId())
                .orElse(null);

        int requestedTotal = (existing != null ? existing.getQuantity() : 0) + request.quantity();
        if (available < requestedTotal) {
            throw new InsufficientStockException(
                    "Insufficient stock for " + product.getName() + ". Available: " + available);
        }

        if (existing != null) {
            existing.setQuantity(requestedTotal);
            cartItemRepository.save(existing);
        } else {
            CartItem item = new CartItem();
            item.setCart(cart);
            item.setProduct(product);
            item.setQuantity(request.quantity());
            cart.getItems().add(item);
            cartItemRepository.save(item);
        }

        return toDto(cartRepository.findByUserIdWithItems(userId).orElse(cart));
    }

    @Transactional
    public CartDto updateQuantity(Long userId, Long productId, int quantity) {
        if (quantity < 1) {
            throw new BadRequestException("Quantity must be at least 1");
        }
        Cart cart = getOrCreateCart(userId);
        CartItem item = cartItemRepository.findByCartIdAndProductId(cart.getId(), productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found in cart: " + productId));

        int available = getAvailableStock(productId);
        if (available < quantity) {
            throw new InsufficientStockException(
                    "Insufficient stock for " + item.getProduct().getName() + ". Available: " + available);
        }

        item.setQuantity(quantity);
        cartItemRepository.save(item);
        return toDto(cartRepository.findByUserIdWithItems(userId).orElse(cart));
    }

    @Transactional
    public CartDto removeCartItem(Long userId, Long productId) {
        Cart cart = getOrCreateCart(userId);
        CartItem item = cartItemRepository.findByCartIdAndProductId(cart.getId(), productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found in cart: " + productId));

        cart.getItems().remove(item);
        cartItemRepository.delete(item);
        return toDto(cartRepository.findByUserIdWithItems(userId).orElse(cart));
    }

    private Cart getOrCreateCart(Long userId) {
        return cartRepository.findByUserIdWithItems(userId).orElseGet(() -> {
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
            Cart created = new Cart();
            created.setUser(user);
            return cartRepository.save(created);
        });
    }

    private int getAvailableStock(Long productId) {
        return inventoryRepository.findByProductId(productId)
                .map(Inventory::getQuantityOnHand)
                .orElse(0);
    }

    private CartDto toDto(Cart cart) {
        List<CartItemDto> itemDtos = cart.getItems().stream()
                .map(item -> {
                    Product p = item.getProduct();
                    BigDecimal lineTotal = p.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
                    String primaryImg = p.getImages().stream()
                            .findFirst()
                            .map(ProductImage::getImageUrl)
                            .orElse(null);
                    return new CartItemDto(
                            item.getId(),
                            p.getId(),
                            p.getName(),
                            p.getSku(),
                            primaryImg,
                            p.getPrice(),
                            item.getQuantity(),
                            lineTotal,
                            getAvailableStock(p.getId()));
                })
                .toList();

        int itemCount = itemDtos.stream().mapToInt(CartItemDto::quantity).sum();
        BigDecimal subtotal = itemDtos.stream()
                .map(CartItemDto::lineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        PricingCalculator.PricingBreakdown breakdown = pricingCalculator.calculate(subtotal);

        return new CartDto(
                cart.getId(),
                cart.getUser().getId(),
                breakdown.currency(),
                itemDtos,
                itemCount,
                breakdown.subtotal(),
                breakdown.shippingFee(),
                breakdown.taxAmount(),
                breakdown.total(),
                breakdown.freeShippingRemaining());
    }
}
