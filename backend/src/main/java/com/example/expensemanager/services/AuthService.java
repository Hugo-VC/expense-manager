package com.example.expensemanager.services;

import com.example.expensemanager.repository.UserRepository;
import com.example.expensemanager.security.PasswordHasher;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    @Autowired
    private UserRepository userRepository;

    public boolean login(String email, String password) {
        return userRepository.findByEmail(email)
                .map(user -> PasswordHasher.passwordMatches(password, user.getPassword()))
                .orElse(false);
    }
}
