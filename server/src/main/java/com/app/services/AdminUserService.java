package com.app.services;

import com.app.models.Publication;
import com.app.models.User;
import com.app.repositories.PublicationRepository;
import com.app.repositories.UserRepository;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class AdminUserService {
    private static final Set<String> DEPARTMENTS = Set.of(
            "Информационные системы", "Прикладная математика", "Вычислительная техника",
            "Программная инженерия", "Экономика и управление");

    private final UserRepository users;
    private final PublicationRepository publications;
    private final PasswordEncoder passwords;

    public AdminUserService(UserRepository users, PublicationRepository publications, PasswordEncoder passwords) {
        this.users = users;
        this.publications = publications;
        this.passwords = passwords;
    }

    public record UserView(Long id, String username, String role, String fullName, String department,
                           Integer age, boolean enabled) { }

    public record UserCreate(String username, String password, String role, String fullName,
                             String department, Integer age, Boolean enabled) { }

    public record UserUpdate(String role, Boolean enabled, String fullName, String department,
                             Integer age, String password) { }

    public List<UserView> list() {
        return users.findAll().stream().map(this::view).toList();
    }

    public UserView create(UserCreate request) {
        String username = requireUsername(request.username());
        if (users.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists");
        }
        User user = new User();
        user.setUsername(username);
        user.setPassword(encodePassword(request.password()));
        user.setRole(normalizeRole(request.role() == null ? "USER" : request.role()));
        user.setFullName(trimToNull(request.fullName()));
        user.setDepartment(normalizeDepartment(request.department()));
        user.setAge(normalizeAge(request.age()));
        user.setEnabled(request.enabled() == null || request.enabled());
        try {
            return view(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists");
        }
    }

    public UserView update(Long id, UserUpdate update, String actorUsername) {
        User user = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (update.role() != null) {
            user.setRole(normalizeRole(update.role()));
        }
        if (update.enabled() != null) {
            if (!update.enabled() && user.getUsername().equals(actorUsername)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot disable your own account");
            }
            user.setEnabled(update.enabled());
        }
        if (update.fullName() != null) {
            user.setFullName(trimToNull(update.fullName()));
        }
        if (update.department() != null) {
            user.setDepartment(normalizeDepartment(update.department()));
        }
        if (update.fullName() != null || update.department() != null) {
            user.setAge(normalizeAge(update.age()));
        } else if (update.age() != null) {
            user.setAge(normalizeAge(update.age()));
        }
        if (update.password() != null && !update.password().isBlank()) {
            user.setPassword(encodePassword(update.password()));
        }
        return view(users.save(user));
    }

    public void delete(Long id, String actorUsername) {
        User user = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (user.getUsername().equals(actorUsername)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot delete your own account");
        }
        List<Publication> owned = publications.findByAuthorId(id);
        publications.deleteAll(owned);
        users.delete(user);
    }

    private UserView view(User user) {
        return new UserView(user.getId(), user.getUsername(), user.getRole(), user.getFullName(),
                user.getDepartment(), user.getAge(), user.isEnabled());
    }

    private String requireUsername(String username) {
        if (username == null || !username.matches("[a-zA-Z0-9_.@+-]{3,50}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid username");
        }
        return username;
    }

    private String encodePassword(String password) {
        if (password == null || password.length() < 8 || password.length() > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be 8-72 characters");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password exceeds 72 UTF-8 bytes");
        }
        return passwords.encode(password);
    }

    private static String normalizeRole(String role) {
        if (!"USER".equals(role) && !"ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role must be USER or ADMIN");
        }
        return role;
    }

    private static String normalizeDepartment(String department) {
        String value = trimToNull(department);
        if (value == null) return null;
        if (!DEPARTMENTS.contains(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown department");
        }
        return value;
    }

    private static Integer normalizeAge(Integer age) {
        if (age == null) return null;
        if (age < 14 || age > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Age must be between 14 and 100");
        }
        return age;
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
