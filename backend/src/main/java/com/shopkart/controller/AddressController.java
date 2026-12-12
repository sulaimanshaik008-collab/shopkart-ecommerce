package com.shopkart.controller;

import com.shopkart.dto.AddressDto;
import com.shopkart.dto.ApiResponse;
import com.shopkart.dto.SaveAddressRequest;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.AddressService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/addresses")
@Tag(name = "Addresses", description = "Customer saved address book CRUD APIs")
public class AddressController {

    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    @GetMapping
    @Operation(summary = "List authenticated customer's saved addresses")
    public ResponseEntity<ApiResponse<List<AddressDto>>> listMyAddresses(
            @AuthenticationPrincipal ShopKartUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Addresses retrieved successfully",
                addressService.listMyAddresses(principal.getId())));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve a saved address by ID (owner or Admin)")
    public ResponseEntity<ApiResponse<AddressDto>> getAddress(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Address retrieved successfully",
                addressService.getAddress(id, principal.getId(), principal.isAdmin())));
    }

    @PostMapping
    @Operation(summary = "Create a new saved address for the authenticated customer")
    public ResponseEntity<ApiResponse<AddressDto>> createAddress(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @Valid @RequestBody SaveAddressRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Address saved successfully",
                        addressService.createAddress(principal.getId(), request)));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing saved address (owner or Admin)")
    public ResponseEntity<ApiResponse<AddressDto>> updateAddress(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long id,
            @Valid @RequestBody SaveAddressRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Address updated successfully",
                addressService.updateAddress(id, principal.getId(), principal.isAdmin(), request)));
    }

    @PatchMapping("/{id}/default")
    @Operation(summary = "Mark a saved address as the default delivery address")
    public ResponseEntity<ApiResponse<AddressDto>> setDefaultAddress(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Default address updated successfully",
                addressService.setDefaultAddress(id, principal.getId(), principal.isAdmin())));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a saved address (rejected if linked to an active order)")
    public ResponseEntity<ApiResponse<Void>> deleteAddress(
            @AuthenticationPrincipal ShopKartUserDetails principal,
            @PathVariable Long id) {
        addressService.deleteAddress(id, principal.getId(), principal.isAdmin());
        return ResponseEntity.ok(ApiResponse.ok("Address deleted successfully", null));
    }
}
