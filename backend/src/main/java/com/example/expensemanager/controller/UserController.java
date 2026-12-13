package com.example.expensemanager.controller;

import com.example.expensemanager.dto.UpdateUserRequest;
import com.example.expensemanager.dto.UserProfileResponse;
import com.example.expensemanager.model.User;
import com.example.expensemanager.repository.UserRepository;
import com.example.expensemanager.security.PasswordHasher;
import com.example.expensemanager.services.ExpenseService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserRepository userRepository;
    private final ExpenseService expenseService;

    public UserController(UserRepository userRepository, ExpenseService expenseService) {
        this.userRepository = userRepository;
        this.expenseService = expenseService;
    }

    @GetMapping("/me")
    public ResponseEntity<?> getProfile(HttpServletRequest request) {
        User user = resolveUser(request);
        if (user == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "No autenticado"));
        }
        return ResponseEntity.ok(new UserProfileResponse(user.getId(), user.getName(), user.getEmail()));
    }

    @PutMapping("/me")
    public ResponseEntity<?> updateProfile(@RequestBody UpdateUserRequest body, HttpServletRequest request) {
        User user = resolveUser(request);
        if (user == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "No autenticado"));
        }

        if (body.getName() != null && !body.getName().isBlank()) {
            user.setName(body.getName().trim());
        }

        boolean emailChange = body.getEmail() != null
                && !body.getEmail().isBlank()
                && !body.getEmail().trim().equalsIgnoreCase(user.getEmail());

        boolean passwordChange = body.getNewPassword() != null && !body.getNewPassword().isBlank();

        if (passwordChange && !PasswordHasher.validNewPassword(body.getNewPassword())) {
            return ResponseEntity.badRequest().body(Map.of("message",
                    "La contraseña debe tener al menos 8 caracteres y hasta 72 bytes."));
        }

        if (emailChange || passwordChange) {
            String current = body.getCurrentPassword();
            if (current == null || !PasswordHasher.passwordMatches(current, user.getPassword())) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "La contraseña actual es incorrecta o falta."));
            }
        }

        if (emailChange) {
            String newEmail = body.getEmail().trim();
            Optional<User> other = userRepository.findByEmail(newEmail);
            if (other.isPresent() && !other.get().getId().equals(user.getId())) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "El email ya está en uso por otra cuenta."));
            }
            user.setEmail(newEmail);
        }

        if (passwordChange) {
            user.setPassword(PasswordHasher.encode(body.getNewPassword()));
        }

        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "message", "Perfil actualizado correctamente",
                "user", new UserProfileResponse(user.getId(), user.getName(), user.getEmail())
        ));
    }

    @Transactional
    @DeleteMapping("/me")
    public ResponseEntity<?> deleteAccount(HttpServletRequest request) {
        User user = resolveUser(request);
        if (user == null) {
            return ResponseEntity.status(HttpServletResponse.SC_UNAUTHORIZED)
                    .body(Map.of("message", "No autenticado"));
        }

        expenseService.deleteAllByUser(user);
        userRepository.delete(user);
        return ResponseEntity.noContent().build();
    }

    private User resolveUser(HttpServletRequest request) {
        Object userIdAttr = request.getAttribute("userId");
        if (userIdAttr == null) {
            return null;
        }
        Long userId;
        try {
            userId = Long.parseLong(userIdAttr.toString());
        } catch (NumberFormatException e) {
            return null;
        }
        return userRepository.findById(userId).orElse(null);
    }
}
