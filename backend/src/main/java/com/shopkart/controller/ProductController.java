package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.PagedResponse;
import com.shopkart.dto.ProductDto;
import com.shopkart.dto.ProductRequest;
import com.shopkart.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/products")
@Tag(name = "Products", description = "Product catalog search, filter, and admin management APIs")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @Operation(summary = "List, search, filter, sort, and paginate products")
    public ResponseEntity<ApiResponse<PagedResponse<ProductDto>>> listProducts(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(defaultValue = "false") boolean inStockOnly,
            @RequestParam(defaultValue = "featured") String sortBy,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "8") int pageSize) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Products retrieved successfully",
                productService.listProducts(
                        search, categoryId, minPrice, maxPrice, inStockOnly, sortBy, page, pageSize)));
    }

    @GetMapping("/featured")
    @Operation(summary = "Retrieve featured products")
    public ResponseEntity<ApiResponse<List<ProductDto>>> getFeaturedProducts() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Featured products retrieved successfully",
                productService.getFeaturedProducts()));
    }

    @GetMapping("/trending")
    @Operation(summary = "Retrieve trending products")
    public ResponseEntity<ApiResponse<List<ProductDto>>> getTrendingProducts() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Trending products retrieved successfully",
                productService.getTrendingProducts()));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve product details by ID")
    public ResponseEntity<ApiResponse<ProductDto>> getProduct(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Product retrieved successfully",
                productService.getProductById(id)));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create product (Admin only)")
    public ResponseEntity<ApiResponse<ProductDto>> createProduct(
            @Valid @RequestBody ProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Product created successfully", productService.createProduct(request)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update product (Admin only)")
    public ResponseEntity<ApiResponse<ProductDto>> updateProduct(
            @PathVariable Long id,
            @Valid @RequestBody ProductRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Product updated successfully",
                productService.updateProduct(id, request)));
    }

    @PatchMapping("/{id}/deactivate")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Deactivate product (Admin only)")
    public ResponseEntity<ApiResponse<ProductDto>> deactivateProduct(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Product deactivated successfully",
                productService.deactivateProduct(id)));
    }
}
