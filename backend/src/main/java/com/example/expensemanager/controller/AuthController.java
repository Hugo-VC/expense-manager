package com.example.expensemanager.controller;

import com.example.expensemanager.model.User;
import com.example.expensemanager.repository.UserRepository;
import com.example.expensemanager.security.PasswordHasher;
import com.example.expensemanager.services.JwtService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final JwtService jwtService;

    public record AuthRequest(String name, String email, String password) {}

    public AuthController(UserRepository userRepository, JwtService jwtService) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AuthRequest loginRequest) {
        if (loginRequest.email() == null || loginRequest.password() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Credenciales inválidas"));
        }
        User user = userRepository.findByEmail(loginRequest.email().trim()).orElse(null);
        if (user == null || !PasswordHasher.passwordMatches(loginRequest.password(), user.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Credenciales inválidas"));
        }
        if (PasswordHasher.needsUpgrade(user.getPassword())) {
            if (loginRequest.password().getBytes(StandardCharsets.UTF_8).length > 72) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "La contraseña anterior requiere recuperación manual."));
            }
            user.setPassword(PasswordHasher.encode(loginRequest.password()));
            userRepository.save(user);
        }
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return ResponseEntity.ok(Map.of("token", token, "message", "Inicio de sesión exitoso"));
    }


    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody AuthRequest request) {
        if (request.name() == null || request.name().isBlank()
                || request.email() == null || request.email().isBlank()
                || !PasswordHasher.validNewPassword(request.password())) {
            return ResponseEntity.badRequest().body(Map.of("message",
                    "Indica nombre, email y una contraseña de al menos 8 caracteres y hasta 72 bytes."));
        }
        String email = request.email().trim();
        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "El email ya está registrado"));
        }

        User user = new User(request.name().trim(), email, PasswordHasher.encode(request.password()));
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("message", "Usuario registrado correctamente"));
    }
}
