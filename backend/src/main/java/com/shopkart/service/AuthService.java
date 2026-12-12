package com.shopkart.service;

import com.shopkart.dto.AuthResponse;
import com.shopkart.dto.LoginRequest;
import com.shopkart.dto.RegisterRequest;
import com.shopkart.dto.UserDto;
import com.shopkart.entity.Role;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import com.shopkart.exception.DuplicateResourceException;
import com.shopkart.exception.ResourceNotFoundException;
import com.shopkart.repository.RoleRepository;
import com.shopkart.repository.UserRepository;
import com.shopkart.security.JwtService;
import com.shopkart.security.ShopKartUserDetails;
import com.shopkart.service.email.EmailNotificationService;
import java.util.Locale;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final String DEFAULT_CUSTOMER_ROLE = "ROLE_CUSTOMER";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserService userService;
    private final EmailNotificationService emailNotificationService;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            UserService userService,
            EmailNotificationService emailNotificationService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.userService = userService;
        this.emailNotificationService = emailNotificationService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new DuplicateResourceException("An account with this email already exists: " + normalizedEmail);
        }

        Role customerRole = roleRepository.findByName(DEFAULT_CUSTOMER_ROLE)
                .orElseThrow(() -> new ResourceNotFoundException("Default role not found: " + DEFAULT_CUSTOMER_ROLE));

        User user = new User();
        user.setRole(customerRole);
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone() != null && !request.phone().isBlank() ? request.phone().trim() : null);
        user.setStatus(UserStatus.ACTIVE);

        User saved = userRepository.save(user);
        emailNotificationService.sendRegistrationWelcome(saved);
        ShopKartUserDetails principal = new ShopKartUserDetails(saved);
        String token = jwtService.generateToken(principal);
        UserDto userDto = userService.getUserById(saved.getId());

        return new AuthResponse(token, "Bearer", jwtService.getExpirationMs(), userDto);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password()));

        ShopKartUserDetails principal = (ShopKartUserDetails) authentication.getPrincipal();
        String token = jwtService.generateToken(principal);
        UserDto userDto = userService.getUserById(principal.getId());

        return new AuthResponse(token, "Bearer", jwtService.getExpirationMs(), userDto);
    }
}
