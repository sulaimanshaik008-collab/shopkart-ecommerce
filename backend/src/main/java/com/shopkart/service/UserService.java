package com.shopkart.service;

import com.shopkart.dto.AddressDto;
import com.shopkart.dto.UpdateProfileRequest;
import com.shopkart.dto.UserDto;
import com.shopkart.entity.Address;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.User;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.AddressRepository;
import com.shopkart.repository.OrderRepository;
import com.shopkart.repository.UserRepository;
import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private static final EnumSet<OrderStatus> EXCLUDED_SPEND_STATUSES =
            EnumSet.of(OrderStatus.CANCELLED, OrderStatus.REFUNDED);

    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final OrderRepository orderRepository;

    public UserService(
            UserRepository userRepository,
            AddressRepository addressRepository,
            OrderRepository orderRepository) {
        this.userRepository = userRepository;
        this.addressRepository = addressRepository;
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public List<UserDto> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::toUserDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserDto getUserById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        return toUserDto(user);
    }

    @Transactional
    public UserDto updateProfile(Long id, UpdateProfileRequest request) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        user.setFullName(request.fullName().trim());
        user.setPhone(request.phone() != null ? request.phone().trim() : null);
        user.setAvatarUrl(request.avatarUrl() != null ? request.avatarUrl().trim() : null);
        User saved = userRepository.save(user);
        return toUserDto(saved);
    }

    @Transactional(readOnly = true)
    public List<AddressDto> getUserAddresses(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User not found with id: " + userId);
        }
        return addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(userId).stream()
                .map(this::toAddressDto)
                .toList();
    }

    private UserDto toUserDto(User user) {
        long totalOrders = orderRepository.countByUserId(user.getId());
        BigDecimal totalSpent = orderRepository.sumTotalSpentByUserId(user.getId(), EXCLUDED_SPEND_STATUSES);
        List<AddressDto> addresses = addressRepository.findByUserIdOrderByIsDefaultDescIdAsc(user.getId())
                .stream()
                .map(this::toAddressDto)
                .toList();

        return new UserDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getAvatarUrl(),
                user.getRole().getName(),
                user.getStatus(),
                totalOrders,
                totalSpent != null ? totalSpent : BigDecimal.ZERO,
                user.getCreatedAt(),
                addresses);
    }

    private AddressDto toAddressDto(Address addr) {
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
