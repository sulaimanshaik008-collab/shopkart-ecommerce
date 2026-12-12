package com.shopkart.service;

import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.ProductDto;
import com.shopkart.dto.ProductRequest;
import com.shopkart.entity.Category;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.MovementType;
import com.shopkart.entity.Product;
import com.shopkart.entity.ProductImage;
import com.shopkart.entity.ReviewStatus;
import com.shopkart.entity.StockMovement;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.CategoryRepository;
import com.shopkart.repository.InventoryRepository;
import com.shopkart.repository.ProductRepository;
import com.shopkart.repository.ReviewRepository;
import com.shopkart.repository.StockMovementRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final InventoryRepository inventoryRepository;
    private final StockMovementRepository stockMovementRepository;
    private final ReviewRepository reviewRepository;

    public ProductService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            InventoryRepository inventoryRepository,
            StockMovementRepository stockMovementRepository,
            ReviewRepository reviewRepository) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.inventoryRepository = inventoryRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.reviewRepository = reviewRepository;
    }

    @Transactional(readOnly = true)
    public PagedResponse<ProductDto> listProducts(
            String search,
            Long categoryId,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            boolean inStockOnly,
            String sortBy,
            int page,
            int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 50);

        Sort sort = switch (sortBy != null ? sortBy : "featured") {
            case "price-asc" -> Sort.by(Sort.Direction.ASC, "price");
            case "price-desc" -> Sort.by(Sort.Direction.DESC, "price");
            case "newest" -> Sort.by(Sort.Direction.DESC, "createdAt");
            default -> Sort.by(Sort.Direction.DESC, "isFeatured").and(Sort.by(Sort.Direction.DESC, "id"));
        };

        Pageable pageable = PageRequest.of(safePage - 1, safeSize, sort);
        Page<Product> productPage = productRepository.searchProducts(
                search != null ? search.trim() : null,
                categoryId,
                minPrice,
                maxPrice,
                inStockOnly,
                pageable);

        List<ProductDto> items = productPage.getContent().stream()
                .map(this::toDto)
                .toList();

        return new PagedResponse<>(
                items,
                productPage.getTotalElements(),
                safePage,
                Math.max(1, productPage.getTotalPages()),
                safeSize);
    }

    @Transactional(readOnly = true)
    public ProductDto getProductById(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return toDto(product);
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getFeaturedProducts() {
        return productRepository.findByIsFeaturedTrueAndIsActiveTrueOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getTrendingProducts() {
        return productRepository.findByIsTrendingTrueAndIsActiveTrueOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public ProductDto createProduct(ProductRequest request) {
        validatePrices(request.price(), request.originalPrice());

        String sku = request.sku().trim();
        String slug = resolveSlug(request.slug(), request.name());

        if (productRepository.existsBySkuIgnoreCase(sku)) {
            throw new DuplicateResourceException("Product SKU already exists: " + sku);
        }
        if (productRepository.existsBySlugIgnoreCase(slug)) {
            throw new DuplicateResourceException("Product slug already exists: " + slug);
        }

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + request.categoryId()));

        Product product = new Product();
        product.setCategory(category);
        product.setSku(sku);
        product.setName(request.name().trim());
        product.setSlug(slug);
        product.setBrand(request.brand().trim());
        product.setShortDescription(request.shortDescription().trim());
        product.setDescription(request.description().trim());
        product.setPrice(request.price());
        product.setOriginalPrice(request.originalPrice());
        product.setSpecifications(request.specifications() != null ? request.specifications() : List.of());
        product.setFeatured(Boolean.TRUE.equals(request.isFeatured()));
        product.setTrending(Boolean.TRUE.equals(request.isTrending()));
        product.setActive(request.isActive() == null || request.isActive());

        syncImages(product, request.images());
        Product saved = productRepository.save(product);

        int initialStock = request.stock() != null ? request.stock() : 0;
        int threshold = request.lowStockThreshold() != null ? request.lowStockThreshold() : 10;

        Inventory inventory = new Inventory();
        inventory.setProduct(saved);
        inventory.setQuantityOnHand(initialStock);
        inventory.setReservedQuantity(0);
        inventory.setLowStockThreshold(threshold);
        Inventory savedInventory = inventoryRepository.save(inventory);
        saved.setInventory(savedInventory);

        if (initialStock > 0) {
            StockMovement movement = new StockMovement();
            movement.setProduct(saved);
            movement.setMovementType(MovementType.RESTOCK);
            movement.setQuantityDelta(initialStock);
            movement.setBalanceAfter(initialStock);
            movement.setReferenceType("PRODUCT_CREATE");
            movement.setReferenceId(saved.getId());
            movement.setNote("Initial stock on product creation");
            stockMovementRepository.save(movement);
        }

        return toDto(saved);
    }

    @Transactional
    public ProductDto updateProduct(Long id, ProductRequest request) {
        validatePrices(request.price(), request.originalPrice());

        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        String sku = request.sku().trim();
        String slug = resolveSlug(request.slug(), request.name());

        if (!product.getSku().equalsIgnoreCase(sku) && productRepository.existsBySkuIgnoreCase(sku)) {
            throw new DuplicateResourceException("Product SKU already exists: " + sku);
        }
        if (!product.getSlug().equalsIgnoreCase(slug) && productRepository.existsBySlugIgnoreCase(slug)) {
            throw new DuplicateResourceException("Product slug already exists: " + slug);
        }

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + request.categoryId()));

        product.setCategory(category);
        product.setSku(sku);
        product.setName(request.name().trim());
        product.setSlug(slug);
        product.setBrand(request.brand().trim());
        product.setShortDescription(request.shortDescription().trim());
        product.setDescription(request.description().trim());
        product.setPrice(request.price());
        product.setOriginalPrice(request.originalPrice());
        if (request.specifications() != null) {
            product.setSpecifications(request.specifications());
        }
        if (request.isFeatured() != null) {
            product.setFeatured(request.isFeatured());
        }
        if (request.isTrending() != null) {
            product.setTrending(request.isTrending());
        }
        if (request.isActive() != null) {
            product.setActive(request.isActive());
        }
        if (request.images() != null) {
            syncImages(product, request.images());
        }

        Product saved = productRepository.save(product);
        return toDto(saved);
    }

    @Transactional
    public ProductDto deactivateProduct(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        product.setActive(false);
        return toDto(productRepository.save(product));
    }

    public ProductDto toDto(Product product) {
        Inventory inv = product.getInventory();
        int stock = inv != null ? inv.getQuantityOnHand() : 0;
        int threshold = inv != null ? inv.getLowStockThreshold() : 10;
        String stockStatus = InventoryService.resolveStockStatus(stock, threshold);

        Integer discountPercent = null;
        if (product.getOriginalPrice() != null && product.getOriginalPrice().compareTo(product.getPrice()) > 0) {
            discountPercent = product.getOriginalPrice()
                    .subtract(product.getPrice())
                    .multiply(BigDecimal.valueOf(100))
                    .divide(product.getOriginalPrice(), 0, RoundingMode.HALF_UP)
                    .intValue();
        }

        long reviewCount = reviewRepository.countByProductIdAndStatus(product.getId(), ReviewStatus.APPROVED);
        Double avgRaw = reviewRepository.findAverageRatingByProductIdAndStatus(product.getId(), ReviewStatus.APPROVED);
        double avgRating = reviewCount > 0 && avgRaw != null
                ? BigDecimal.valueOf(avgRaw).setScale(1, RoundingMode.HALF_UP).doubleValue()
                : 0.0;

        List<String> imageUrls = product.getImages().stream()
                .map(ProductImage::getImageUrl)
                .toList();

        return new ProductDto(
                product.getId(),
                product.getSku(),
                product.getName(),
                product.getSlug(),
                product.getCategory().getId(),
                product.getCategory().getName(),
                product.getBrand(),
                product.getShortDescription(),
                product.getDescription(),
                product.getPrice(),
                product.getOriginalPrice(),
                discountPercent,
                avgRating,
                reviewCount,
                stock,
                threshold,
                stockStatus,
                imageUrls,
                product.getSpecifications(),
                product.isFeatured(),
                product.isTrending(),
                product.isActive(),
                product.getCreatedAt());
    }

    private void validatePrices(BigDecimal price, BigDecimal originalPrice) {
        if (originalPrice != null && originalPrice.compareTo(price) < 0) {
            throw new BadRequestException("Original price cannot be lower than current price");
        }
    }

    private void syncImages(Product product, List<String> imageUrls) {
        product.getImages().clear();
        if (imageUrls == null || imageUrls.isEmpty()) {
            return;
        }
        List<ProductImage> built = new ArrayList<>();
        for (int i = 0; i < imageUrls.size(); i++) {
            String url = imageUrls.get(i);
            if (url == null || url.isBlank()) {
                continue;
            }
            ProductImage img = new ProductImage();
            img.setProduct(product);
            img.setImageUrl(url.trim());
            img.setAltText(product.getName());
            img.setSortOrder(i);
            img.setPrimary(i == 0);
            built.add(img);
        }
        product.getImages().addAll(built);
    }

    private String resolveSlug(String rawSlug, String fallbackName) {
        String source = (rawSlug != null && !rawSlug.isBlank()) ? rawSlug : fallbackName;
        return source.toLowerCase(Locale.ROOT)
                .trim()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
    }
}
