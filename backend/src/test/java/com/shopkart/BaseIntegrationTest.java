package com.shopkart;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopkart.entity.Category;
import com.shopkart.entity.Inventory;
import com.shopkart.entity.Product;
import com.shopkart.entity.ProductImage;
import com.shopkart.entity.ProductSpecification;
import com.shopkart.entity.Role;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import com.shopkart.repository.AddressRepository;
import com.shopkart.repository.CancellationRequestRepository;
import com.shopkart.repository.CartItemRepository;
import com.shopkart.repository.CartRepository;
import com.shopkart.repository.CategoryRepository;
import com.shopkart.repository.EmailNotificationLogRepository;
import com.shopkart.repository.InventoryRepository;
import com.shopkart.repository.OrderItemRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.PaymentRepository;
import com.shopkart.repository.PaymentTransactionRepository;
import com.shopkart.repository.ProductRepository;
import com.shopkart.repository.RefundRepository;
import com.shopkart.repository.ReviewRepository;
import com.shopkart.repository.RoleRepository;
import com.shopkart.repository.ShipmentRepository;
import com.shopkart.repository.ShipmentStatusHistoryRepository;
import com.shopkart.repository.StockMovementRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.repository.WishlistItemRepository;
import com.shopkart.repository.WishlistRepository;
import com.shopkart.security.JwtService;
import com.shopkart.security.ShopKartUserDetails;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseIntegrationTest {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected PasswordEncoder passwordEncoder;

    @Autowired
    protected JwtService jwtService;

    @Autowired
    protected RoleRepository roleRepository;

    @Autowired
    protected UserRepository userRepository;

    @Autowired
    protected AddressRepository addressRepository;

    @Autowired
    protected CategoryRepository categoryRepository;

    @Autowired
    protected ProductRepository productRepository;

    @Autowired
    protected InventoryRepository inventoryRepository;

    @Autowired
    protected StockMovementRepository stockMovementRepository;

    @Autowired
    protected CartRepository cartRepository;

    @Autowired
    protected CartItemRepository cartItemRepository;

    @Autowired
    protected WishlistRepository wishlistRepository;

    @Autowired
    protected WishlistItemRepository wishlistItemRepository;

    @Autowired
    protected OrderRepository orderRepository;

    @Autowired
    protected OrderItemRepository orderItemRepository;

    @Autowired
    protected PaymentRepository paymentRepository;

    @Autowired
    protected ReviewRepository reviewRepository;

    @Autowired
    protected PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    protected CancellationRequestRepository cancellationRequestRepository;

    @Autowired
    protected RefundRepository refundRepository;

    @Autowired
    protected ShipmentStatusHistoryRepository shipmentStatusHistoryRepository;

    @Autowired
    protected ShipmentRepository shipmentRepository;

    @Autowired
    protected EmailNotificationLogRepository emailNotificationLogRepository;

    protected Role customerRole;
    protected Role adminRole;

    @BeforeEach
    void cleanAndSeedRoles() {
        emailNotificationLogRepository.deleteAll();
        shipmentStatusHistoryRepository.deleteAll();
        shipmentRepository.deleteAll();
        refundRepository.deleteAll();
        cancellationRequestRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        reviewRepository.deleteAll();
        paymentRepository.deleteAll();
        orderItemRepository.deleteAll();
        orderRepository.deleteAll();
        cartItemRepository.deleteAll();
        cartRepository.deleteAll();
        wishlistItemRepository.deleteAll();
        wishlistRepository.deleteAll();
        stockMovementRepository.deleteAll();
        inventoryRepository.deleteAll();
        productRepository.deleteAll();
        categoryRepository.deleteAll();
        addressRepository.deleteAll();
        userRepository.deleteAll();

        customerRole = roleRepository.findByName("ROLE_CUSTOMER").orElseGet(() -> {
            Role role = new Role();
            role.setName("ROLE_CUSTOMER");
            role.setDescription("Standard customer");
            return roleRepository.save(role);
        });

        adminRole = roleRepository.findByName("ROLE_ADMIN").orElseGet(() -> {
            Role role = new Role();
            role.setName("ROLE_ADMIN");
            role.setDescription("Store administrator");
            return roleRepository.save(role);
        });
    }

    protected User createUser(String fullName, String email, String rawPassword, Role role, UserStatus status) {
        User user = new User();
        user.setRole(role);
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setPhone("+91-9876543210");
        user.setStatus(status);
        return userRepository.save(user);
    }

    protected String bearerTokenFor(User user) {
        return "Bearer " + jwtService.generateToken(new ShopKartUserDetails(user));
    }

    protected Category createCategory(String name, String slug, boolean active) {
        Category category = new Category();
        category.setName(name);
        category.setSlug(slug);
        category.setDescription(name + " description");
        category.setActive(active);
        return categoryRepository.save(category);
    }

    protected Product createProductWithInventory(
            Category category,
            String sku,
            String name,
            String slug,
            BigDecimal price,
            int stock,
            int threshold,
            boolean featured,
            boolean trending) {
        Product product = new Product();
        product.setCategory(category);
        product.setSku(sku);
        product.setName(name);
        product.setSlug(slug);
        product.setBrand("ShopKart Brand");
        product.setShortDescription("Short description for " + name);
        product.setDescription("Full description for " + name);
        product.setPrice(price);
        product.setOriginalPrice(price.add(new BigDecimal("200.00")));
        product.setSpecifications(List.of(new ProductSpecification("Warranty", "1 Year")));
        product.setFeatured(featured);
        product.setTrending(trending);
        product.setActive(true);

        ProductImage img = new ProductImage();
        img.setProduct(product);
        img.setImageUrl("https://example.com/images/" + slug + ".jpg");
        img.setAltText(name);
        img.setSortOrder(0);
        img.setPrimary(true);
        product.setImages(List.of(img));

        Product saved = productRepository.save(product);

        Inventory inventory = new Inventory();
        inventory.setProduct(saved);
        inventory.setQuantityOnHand(stock);
        inventory.setReservedQuantity(0);
        inventory.setLowStockThreshold(threshold);
        inventoryRepository.save(inventory);

        return saved;
    }
}
