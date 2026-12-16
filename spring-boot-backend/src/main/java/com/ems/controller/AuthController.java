package com.ems.controller;

import com.ems.entity.Employee;
import com.ems.entity.User;
import com.ems.repository.EmployeeRepository;
import com.ems.repository.UserRepository;
import com.ems.security.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthController(
        UserRepository userRepository,
        EmployeeRepository employeeRepository,
        PasswordEncoder passwordEncoder,
        JwtUtil jwtUtil
    ) {
        this.userRepository = userRepository;
        this.employeeRepository = employeeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/bootstrap-admin")
    public ResponseEntity<?> bootstrapAdmin(@RequestBody Map<String, String> body) {
        if (userRepository.countByRole(User.Role.ADMIN) > 0) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin already initialized."));
        }
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");
        String username = body.getOrDefault("username", "System Administrator").trim();

        if (email.isEmpty() || password.length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("error", "Valid email and 8+ char password required."));
        }

        User admin = new User();
        admin.setUsername(username);
        admin.setEmail(email);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setRole(User.Role.ADMIN);
        userRepository.save(admin);

        String token = jwtUtil.generateToken(admin.getEmail(), admin.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("token", token, "user", Map.of(
            "id", admin.getId(),
            "username", admin.getUsername(),
            "email", admin.getEmail(),
            "role", admin.getRole().name()
        )));
    }

    @PostMapping("/register")
    public ResponseEntity<?> registerEmployee(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Account already exists."));
        }
        Employee emp = employeeRepository.findByEmailIgnoreCase(email).orElse(null);
        if (emp == null || password.length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("error", "Directory email and 8+ char password required."));
        }

        User user = new User();
        user.setUsername(emp.getFirstName() + " " + emp.getLastName());
        user.setEmail(emp.getEmail().toLowerCase());
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(User.Role.EMPLOYEE);
        user.setEmployee(emp);
        userRepository.save(user);

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("token", token));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null || !passwordEncoder.matches(password, user.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid credentials."));
        }

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name());
        return ResponseEntity.ok(Map.of("token", token, "user", Map.of(
            "id", user.getId(),
            "username", user.getUsername(),
            "email", user.getEmail(),
            "role", user.getRole().name(),
            "employee_id", user.getEmployee() != null ? user.getEmployee().getId() : null
        )));
    }
}
