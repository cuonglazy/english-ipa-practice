package com.evolve.platform.auth;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class PasswordService {

    private final PasswordEncoder passwordEncoder;
    private final String dummyHash;

    public PasswordService(PasswordEncoder passwordEncoder) {
        this.passwordEncoder = passwordEncoder;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    public String hash(String rawPassword) {
        return passwordEncoder.encode(rawPassword);
    }

    public boolean matches(String rawPassword, String passwordHash) {
        boolean supportedHash = passwordHash != null
                && (passwordHash.startsWith("$2a$")
                || passwordHash.startsWith("$2b$")
                || passwordHash.startsWith("$2y$"));
        boolean matches = passwordEncoder.matches(rawPassword, supportedHash ? passwordHash : dummyHash);
        return supportedHash && matches;
    }

    public void performDummyCheck(String rawPassword) {
        passwordEncoder.matches(rawPassword, dummyHash);
    }
}
