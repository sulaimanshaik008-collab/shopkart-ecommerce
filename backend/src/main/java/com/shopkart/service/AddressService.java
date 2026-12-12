package com.shopkart.service;

import com.shopkart.dto.AddressDto;
import com.shopkart.dto.SaveAddressRequest;
import com.shopkart.entity.Address;
import com.shopkart.entity.AddressType;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.User;
import com.shopkart.exception.BadRequestException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.AddressRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.UserRepository;
import java.util.EnumSet;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AddressService {

    private static final EnumSet<OrderStatus> ACTIVE_ORDER_STATUSES =
            EnumSet.of(OrderStatus.PENDING, OrderStatus.PROCESSING, OrderStatus.SHIPPED);

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;

    public AddressService(
            AddressRepository addressRepository,
            UserRepository userRepository,
            OrderRepository orderRepository) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public List<AddressDto> listMyAddresses(Long userId) {
        return addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AddressDto getAddress(Long addressId, Long actorUserId, boolean isAdmin) {
        Address address = findOwnedOrAdmin(addressId, actorUserId, isAdmin);
        return toDto(address);
    }

    @Transactional
    public AddressDto createAddress(Long userId, SaveAddressRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        List<Address> existing = addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(userId);
        boolean shouldBeDefault = existing.isEmpty() || Boolean.TRUE.equals(request.isDefault());

        if (shouldBeDefault) {
            clearDefaults(existing);
        }

        Address address = new Address();
        address.setUser(user);
        applyRequest(address, request);
        address.setDefault(shouldBeDefault);

        return toDto(addressRepository.save(address));
    }

    @Transactional
    public AddressDto updateAddress(Long addressId, Long actorUserId, boolean isAdmin, SaveAddressRequest request) {
        Address address = findOwnedOrAdmin(addressId, actorUserId, isAdmin);
        Long ownerId = address.getUser().getId();

        applyRequest(address, request);
        if (Boolean.TRUE.equals(request.isDefault())) {
            clearDefaults(addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(ownerId));
            address.setDefault(true);
        } else if (Boolean.FALSE.equals(request.isDefault())) {
            address.setDefault(false);
        }

        return toDto(addressRepository.save(address));
    }

    @Transactional
    public AddressDto setDefaultAddress(Long addressId, Long actorUserId, boolean isAdmin) {
        Address address = findOwnedOrAdmin(addressId, actorUserId, isAdmin);
        Long ownerId = address.getUser().getId();

        clearDefaults(addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(ownerId));
        address.setDefault(true);
        return toDto(addressRepository.save(address));
    }

    @Transactional
    public void deleteAddress(Long addressId, Long actorUserId, boolean isAdmin) {
        Address address = findOwnedOrAdmin(addressId, actorUserId, isAdmin);
        if (orderRepository.existsByShippingAddressIdAndStatusIn(address.getId(), ACTIVE_ORDER_STATUSES)) {
            throw new BadRequestException(
                    "Cannot delete an address currently referenced by an active in-progress order");
        }

        boolean wasDefault = address.isDefault();
        Long ownerId = address.getUser().getId();
        addressRepository.delete(address);

        if (wasDefault) {
            List<Address> remaining = addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(ownerId);
            if (!remaining.isEmpty()) {
                Address next = remaining.get(0);
                next.setDefault(true);
                addressRepository.save(next);
            }
        }
    }

    private Address findOwnedOrAdmin(Long addressId, Long actorUserId, boolean isAdmin) {
        Address address = addressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found with id: " + addressId));
        if (!isAdmin && !address.getUser().getId().equals(actorUserId)) {
            throw new AccessDeniedException("You do not have permission to access this address");
        }
        return address;
    }

    private void clearDefaults(List<Address> addresses) {
        for (Address existing : addresses) {
            if (existing.isDefault()) {
                existing.setDefault(false);
                addressRepository.save(existing);
            }
        }
    }

    private void applyRequest(Address address, SaveAddressRequest request) {
        address.setRecipientName(request.recipientName().trim());
        address.setPhone(request.phone().trim());
        address.setStreet(request.street().trim());
        address.setAddressLine2(request.addressLine2() != null && !request.addressLine2().isBlank()
                ? request.addressLine2().trim()
                : null);
        address.setCity(request.city().trim());
        address.setState(request.state().trim());
        address.setPostalCode(request.postalCode().trim());
        address.setCountry(request.country().trim());
        address.setAddressType(request.addressType() != null ? request.addressType() : AddressType.HOME);
    }

    public AddressDto toDto(Address addr) {
        return new AddressDto(
                addr.getId(),
                addr.getRecipientName(),
                addr.getPhone(),
                addr.getStreet(),
                addr.getAddressLine2(),
                addr.getCity(),
                addr.getState(),
                addr.getPostalCode(),
                addr.getCountry(),
                addr.getAddressType(),
                addr.isDefault());
    }
}
