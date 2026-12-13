package com.example.expensemanager.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

public final class PasswordHasher {
    private static final BCryptPasswordEncoder BCRYPT = new BCryptPasswordEncoder();

    private PasswordHasher() {}

    public static boolean validNewPassword(String password) {
        return password != null && !password.isBlank() && password.length() >= 8
                && password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    public static String encode(String password) {
        if (password == null || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("La contraseña supera el límite de bcrypt.");
        }
        return BCRYPT.encode(password);
    }

    private static String md5Hex(String rawPassword) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] digest = md.digest(rawPassword.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(32);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("MD5 no disponible", e);
        }
    }

    public static boolean passwordMatches(String plainPassword, String stored) {
        if (plainPassword == null || stored == null) {
            return false;
        }
        if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
            return plainPassword.getBytes(StandardCharsets.UTF_8).length <= 72
                    && BCRYPT.matches(plainPassword, stored);
        }
        if (stored.matches("(?i)[0-9a-f]{32}")) {
            return md5Hex(plainPassword).equalsIgnoreCase(stored);
        }
        // Los hashes MD5 no pueden aceptarse como contraseña en texto plano.
        return stored.equals(plainPassword);
    }

    public static boolean needsUpgrade(String stored) {
        return !stored.startsWith("$2a$") && !stored.startsWith("$2b$") && !stored.startsWith("$2y$");
    }
}
