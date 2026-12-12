package com.shopkart.service;

import com.shopkart.dto.WishlistDto;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.Product;
import com.shopkart.entity.ProductImage;
import com.shopkart.entity.User;
import com.shopkart.entity.Wishlist;
import com.shopkart.entity.WishlistItem;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.InventoryRepository;
import com.shopkart.repository.ProductRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.repository.WishlistItemRepository;
import com.shopkart.repository.WishlistRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WishlistService {

    private final WishlistRepository wishlistRepository;
    private final WishlistItemRepository wishlistItemRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final InventoryRepository inventoryRepository;

    public WishlistService(
            WishlistRepository wishlistRepository,
            WishlistItemRepository wishlistItemRepository,
            UserRepository userRepository,
            ProductRepository productRepository,
            InventoryRepository inventoryRepository) {
        this.wishlistRepository = wishlistRepository;
        this.wishlistItemRepository = wishlistItemRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.inventoryRepository = inventoryRepository;
    }

    @Transactional
    public WishlistDto getWishlist(Long userId) {
        Wishlist wishlist = getOrCreateWishlist(userId);
        return toDto(wishlist);
    }

    @Transactional
    public WishlistDto addProduct(Long userId, Long productId) {
        Wishlist wishlist = getOrCreateWishlist(userId);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));

        if (wishlistItemRepository.findByWishlistIdAndProductId(wishlist.getId(), productId).isPresent()) {
            throw new DuplicateResourceException("Product is already in wishlist");
        }

        WishlistItem item = new WishlistItem();
        item.setWishlist(wishlist);
        item.setProduct(product);
        wishlist.getItems().add(item);
        wishlistItemRepository.save(item);

        return toDto(wishlistRepository.findByUserIdWithItems(userId).orElse(wishlist));
    }

    @Transactional
    public WishlistDto removeProduct(Long userId, Long productId) {
        Wishlist wishlist = getOrCreateWishlist(userId);
        WishlistItem item = wishlistItemRepository.findByWishlistIdAndProductId(wishlist.getId(), productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found in wishlist: " + productId));

        wishlist.getItems().remove(item);
        wishlistItemRepository.delete(item);
        return toDto(wishlistRepository.findByUserIdWithItems(userId).orElse(wishlist));
    }

    private Wishlist getOrCreateWishlist(Long userId) {
        return wishlistRepository.findByUserIdWithItems(userId).orElseGet(() -> {
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
            Wishlist created = new Wishlist();
            created.setUser(user);
            return wishlistRepository.save(created);
        });
    }

    private WishlistDto toDto(Wishlist wishlist) {
        List<WishlistDto.WishlistItemDto> items = wishlist.getItems().stream()
                .map(item -> {
                    Product p = item.getProduct();
                    String imageUrl = p.getImages().stream()
                            .findFirst()
                            .map(ProductImage::getImageUrl)
                            .orElse(null);
                    int stock = inventoryRepository.findByProductId(p.getId())
                            .map(Inventory::getQuantityOnHand)
                            .orElse(0);
                    return new WishlistDto.WishlistItemDto(
                            item.getId(),
                            p.getId(),
                            p.getName(),
                            p.getSku(),
                            p.getPrice(),
                            imageUrl,
                            stock,
                            item.getCreatedAt());
                })
                .toList();

        return new WishlistDto(wishlist.getId(), wishlist.getUser().getId(), items);
    }
}
