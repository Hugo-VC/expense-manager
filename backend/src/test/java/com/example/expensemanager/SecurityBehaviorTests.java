package com.example.expensemanager;

import com.example.expensemanager.controller.AuthController;
import com.example.expensemanager.controller.ExpenseController;
import com.example.expensemanager.model.Category;
import com.example.expensemanager.model.Expense;
import com.example.expensemanager.model.User;
import com.example.expensemanager.repository.ExpenseRepository;
import com.example.expensemanager.repository.UserRepository;
import com.example.expensemanager.security.JwtAuthenticationFilter;
import com.example.expensemanager.security.PasswordHasher;
import com.example.expensemanager.services.ExpenseService;
import com.example.expensemanager.services.JwtService;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class SecurityBehaviorTests {
    @Mock UserRepository users;
    @Mock ExpenseRepository expenses;
    @Mock ExpenseService service;

    private MockMvc mvc;
    private JwtService jwt;

    @BeforeEach
    void setUp() {
        jwt = new JwtService(Keys.hmacShaKeyFor("test-key-for-jwt-signing-at-least-32-bytes".getBytes(StandardCharsets.UTF_8)));
        mvc = MockMvcBuilders.standaloneSetup(
                        new AuthController(users, jwt), new ExpenseController(service, users, expenses))
                .addFilters(new JwtAuthenticationFilter(jwt))
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void registrationIgnoresSuppliedIdAndStoresBcrypt() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"id": 42, "name": "Ana", "email": "ana@example.test", "password": "password123"}
                                """))
                .andExpect(status().isOk());

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users).save(saved.capture());
        assertNull(saved.getValue().getId());
        assertTrue(saved.getValue().getPassword().startsWith("$2"));
        assertTrue(PasswordHasher.passwordMatches("password123", saved.getValue().getPassword()));
    }

    @Test
    void legacyPasswordIsUpgradedAndMd5HashIsNotAValidPassword() throws Exception {
        User user = new User("Ana", "ana@example.test", "5f4dcc3b5aa765d61d8327deb882cf99");
        user.setId(1L);
        when(users.findByEmail(user.getEmail())).thenReturn(Optional.of(user));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"ana@example.test","password":"%s"}
                                """.formatted(user.getPassword())))
                .andExpect(status().isUnauthorized());
        verify(users, never()).save(any());

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"ana@example.test","password":"password"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString());
        verify(users).save(user);
        assertTrue(user.getPassword().startsWith("$2"));
        assertTrue(PasswordHasher.passwordMatches("password", user.getPassword()));
    }

    @Test
    void legacyPlaintextIsUpgradedOnLogin() throws Exception {
        User user = new User("Ana", "ana@example.test", "old password");
        user.setId(1L);
        when(users.findByEmail(user.getEmail())).thenReturn(Optional.of(user));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"ana@example.test","password":"old password"}
                                """))
                .andExpect(status().isOk());
        verify(users).save(user);
        assertTrue(user.getPassword().startsWith("$2"));
        assertTrue(PasswordHasher.passwordMatches("old password", user.getPassword()));
    }

    @Test
    void bcryptRejectsOverlongPasswordsInsteadOfTruncating() {
        String password = "a".repeat(72);
        String encoded = PasswordHasher.encode(password);
        assertTrue(PasswordHasher.passwordMatches(password, encoded));
        assertFalse(PasswordHasher.passwordMatches(password + "b", encoded));
        assertFalse(PasswordHasher.validNewPassword("        "));
        assertFalse(PasswordHasher.validNewPassword("é".repeat(37)));
    }

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mvc.perform(get("/api/expenses")).andExpect(status().isUnauthorized());
        verifyNoInteractions(expenses);
    }

    @Test
    void transactionOperationsAreScopedToTokenOwner() throws Exception {
        String token = "Bearer " + jwt.generateToken(1L, "ana@example.test");
        User user = new User("Ana", "ana@example.test", "secret");
        user.setId(1L);
        Expense own = new Expense("Compra", 10.0, LocalDate.of(2026, 1, 1),
                new Category("Gasto"), user, null);
        when(expenses.findByUserId(1L)).thenReturn(List.of(own));
        when(expenses.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        mvc.perform(get("/api/expenses").header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].description").value("Compra"))
                .andExpect(jsonPath("$[0].user").doesNotExist());
        mvc.perform(delete("/api/expenses/99").header("Authorization", token))
                .andExpect(status().isNotFound());
        mvc.perform(put("/api/expenses/99").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isNotFound());
        verify(expenses, never()).delete(any());
        verify(expenses, never()).save(any());
    }

    @Test
    void creatingTransactionDoesNotReuseProvidedId() throws Exception {
        User user = new User("Ana", "ana@example.test", "secret");
        user.setId(1L);
        when(users.findById(1L)).thenReturn(Optional.of(user));
        when(service.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        mvc.perform(post("/api/expenses").header("Authorization", "Bearer " + jwt.generateToken(1L, user.getEmail()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"id":99,"description":"Compra","amount":10,"date":"2026-01-01",
                                 "user":{"id":2},"category":{"id":1,"name":"Gasto"}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expense.user").doesNotExist());
        ArgumentCaptor<Expense> saved = ArgumentCaptor.forClass(Expense.class);
        verify(service).save(saved.capture());
        assertNull(saved.getValue().getId());
        assertSame(user, saved.getValue().getUser());
    }
}
