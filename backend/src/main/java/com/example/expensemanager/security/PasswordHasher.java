package com.example.expensemanager.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Almacena y verifica contraseñas como hash MD5 (hex minúsculas, 32 caracteres).
 * {@link #passwordMatches} acepta también contraseñas antiguas guardadas en texto plano.
 */
public final class PasswordHasher {

    private PasswordHasher() {}

    public static String md5Hex(String rawPassword) {
        if (rawPassword == null) {
            return null;
        }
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

    /**
     * Comprueba la contraseña en claro frente al valor guardado (MD5 hex o texto plano heredado).
     */
    public static boolean passwordMatches(String plainPassword, String stored) {
        if (plainPassword == null || stored == null) {
            return false;
        }
        String hashed = md5Hex(plainPassword);
        if (hashed.equals(stored)) {
            return true;
        }
        return stored.equals(plainPassword);
    }
}
