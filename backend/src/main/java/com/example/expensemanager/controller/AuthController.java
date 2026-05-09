package com.example.expensemanager.controller;

import com.example.expensemanager.model.User;
import com.example.expensemanager.repository.UserRepository;
import com.example.expensemanager.security.PasswordHasher;
import com.example.expensemanager.services.JwtService; // ✅ usamos el nuevo JwtService

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:4200")
public class AuthController {

    private final UserRepository userRepository;
    private final JwtService jwtService; // ✅ reemplazamos JwtAuthenticationFilter por JwtService

    public AuthController(UserRepository userRepository, JwtService jwtService) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody User loginRequest) {
        Optional<User> user = userRepository.findByEmail(loginRequest.getEmail());

        if (user.isPresent()
                && PasswordHasher.passwordMatches(loginRequest.getPassword(), user.get().getPassword())) {
            String token = jwtService.generateToken(user.get().getId(), user.get().getEmail());

            return ResponseEntity.ok(Map.of(
                "token", token,
                "message", "Inicio de sesión exitoso"
            ));
        } else {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Credenciales inválidas"));
        }
    }


    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {
        if (userRepository.findByEmail(user.getEmail()).isPresent()) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "El email ya está registrado"));
        }

        user.setPassword(PasswordHasher.md5Hex(user.getPassword()));
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("message", "Usuario registrado correctamente"));
    }
}
