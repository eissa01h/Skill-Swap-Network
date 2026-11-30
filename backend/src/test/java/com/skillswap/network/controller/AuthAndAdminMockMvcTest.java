package com.skillswap.network.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.skillswap.network.dto.AdminStatsDto;
import com.skillswap.network.dto.AuthResponse;
import com.skillswap.network.dto.LoginRequest;
import com.skillswap.network.dto.RegisterRequest;
import com.skillswap.network.entity.User;
import com.skillswap.network.exception.GlobalExceptionHandler;
import com.skillswap.network.exception.UnauthorizedException;
import com.skillswap.network.repository.UserRepository;
import com.skillswap.network.security.JwtAuthenticationFilter;
import com.skillswap.network.security.JwtTokenProvider;
import com.skillswap.network.security.RateLimiterService;
import com.skillswap.network.security.SecurityConfig;
import com.skillswap.network.security.TokenBlacklistService;
import com.skillswap.network.service.AdminService;
import com.skillswap.network.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {AuthController.class, AdminController.class})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, GlobalExceptionHandler.class})
class AuthAndAdminMockMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private AuthService authService;

    @MockBean
    private AdminService adminService;

    @MockBean
    private RateLimiterService rateLimiterService;

    @MockBean
    private JwtTokenProvider jwtTokenProvider;

    @MockBean
    private TokenBlacklistService tokenBlacklistService;

    @MockBean
    private UserDetailsService userDetailsService;

    @MockBean
    private UserRepository userRepository;

    @BeforeEach
    void setUp() {
        when(rateLimiterService.isAllowed(anyString())).thenReturn(true);
    }

    @Test
    @DisplayName("POST /api/v1/auth/register creates user and returns 201 with ROLE_USER")
    void registerReturnsCreated() throws Exception {
        UUID userId = UUID.randomUUID();
        AuthResponse response = new AuthResponse("jwt-reg-token", userId, "alice@example.com", "Alice", "ROLE_USER", null);
        when(authService.register(any(RegisterRequest.class))).thenReturn(response);

        RegisterRequest request = new RegisterRequest("Alice", "alice@example.com", "SecurePass123!");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.email").value("alice@example.com"))
                .andExpect(jsonPath("$.data.role").value("ROLE_USER"))
                .andExpect(jsonPath("$.data.token").value("jwt-reg-token"));
    }

    @Test
    @DisplayName("POST /api/v1/auth/register rejects invalid payload with 400")
    void registerRejectsInvalidPayload() throws Exception {
        RegisterRequest invalid = new RegisterRequest("", "not-an-email", "123");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /api/v1/auth/login returns 200 with JWT on valid credentials")
    void loginReturnsToken() throws Exception {
        UUID userId = UUID.randomUUID();
        AuthResponse response = new AuthResponse("jwt-login-token", userId, "alice@example.com", "Alice", "ROLE_USER", null);
        when(authService.login(any(LoginRequest.class))).thenReturn(response);

        LoginRequest request = new LoginRequest("alice@example.com", "SecurePass123!");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").value("jwt-login-token"));
    }

    @Test
    @DisplayName("POST /api/v1/auth/login returns 401 on invalid credentials")
    void loginRejectsBadCredentials() throws Exception {
        when(authService.login(any(LoginRequest.class)))
                .thenThrow(new UnauthorizedException("Invalid email or password"));

        LoginRequest request = new LoginRequest("alice@example.com", "WrongPass!");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @DisplayName("POST /api/v1/auth/logout invalidates token and blacklisted token cannot access admin endpoint")
    void logoutInvalidatesToken() throws Exception {
        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer jwt-active-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        verify(authService).logout("Bearer jwt-active-token");

        when(tokenBlacklistService.isBlacklisted("jwt-active-token")).thenReturn(true);
        mockMvc.perform(get("/api/v1/admin/stats")
                        .header("Authorization", "Bearer jwt-active-token"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Admin endpoints reject unauthenticated and ROLE_USER requests with 403")
    void adminEndpointsRejectUnauthorizedUsers() throws Exception {
        mockMvc.perform(get("/api/v1/admin/reports"))
                .andExpect(status().isForbidden());

        when(tokenBlacklistService.isBlacklisted("user-jwt")).thenReturn(false);
        when(jwtTokenProvider.validateToken("user-jwt")).thenReturn(true);
        when(jwtTokenProvider.getUsernameFromJwt("user-jwt")).thenReturn("member@example.com");
        when(userDetailsService.loadUserByUsername("member@example.com")).thenReturn(
                new org.springframework.security.core.userdetails.User(
                        "member@example.com",
                        "hash",
                        List.of(new SimpleGrantedAuthority("ROLE_USER"))
                )
        );

        mockMvc.perform(get("/api/v1/admin/reports")
                        .header("Authorization", "Bearer user-jwt"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Admin endpoints reject ROLE_ADMIN when email is not designated admin")
    void adminEndpointsRejectNonDesignatedAdminEmail() throws Exception {
        when(tokenBlacklistService.isBlacklisted("imposter-admin-jwt")).thenReturn(false);
        when(jwtTokenProvider.validateToken("imposter-admin-jwt")).thenReturn(true);
        when(jwtTokenProvider.getUsernameFromJwt("imposter-admin-jwt")).thenReturn("imposter@example.com");
        when(userDetailsService.loadUserByUsername("imposter@example.com")).thenReturn(
                new org.springframework.security.core.userdetails.User(
                        "imposter@example.com",
                        "hash",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                )
        );

        mockMvc.perform(get("/api/v1/admin/reports")
                        .header("Authorization", "Bearer imposter-admin-jwt"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Admin endpoints allow designated admin with ROLE_ADMIN")
    void adminEndpointsAllowDesignatedAdmin() throws Exception {
        User adminUser = new User(AuthService.ADMIN_EMAIL, "hash", "ROLE_ADMIN");
        when(tokenBlacklistService.isBlacklisted("admin-jwt")).thenReturn(false);
        when(jwtTokenProvider.validateToken("admin-jwt")).thenReturn(true);
        when(jwtTokenProvider.getUsernameFromJwt("admin-jwt")).thenReturn(AuthService.ADMIN_EMAIL);
        when(userDetailsService.loadUserByUsername(AuthService.ADMIN_EMAIL)).thenReturn(
                new org.springframework.security.core.userdetails.User(
                        AuthService.ADMIN_EMAIL,
                        "hash",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                )
        );
        AdminStatsDto stats = new AdminStatsDto();
        stats.setTotalUsers(10L);
        when(authService.getAuthenticatedUser(AuthService.ADMIN_EMAIL)).thenReturn(adminUser);
        when(adminService.getReports("ALL")).thenReturn(List.of());
        when(adminService.getAdminStats()).thenReturn(stats);

        mockMvc.perform(get("/api/v1/admin/reports")
                        .header("Authorization", "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(get("/api/v1/admin/stats")
                        .header("Authorization", "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalUsers").value(10));
    }
}
