package com.app.services;

import com.app.models.Publication;
import com.app.models.User;
import com.app.repositories.PublicationRepository;
import com.app.repositories.UserRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class ProfileService {
    private final UserRepository users;
    private final PublicationRepository publications;

    public ProfileService(UserRepository users, PublicationRepository publications) {
        this.users = users;
        this.publications = publications;
    }

    public record ProfileView(Long id, String username, String role, String fullName, String department,
                              Integer age, boolean enabled, long publicationCount, boolean hasAvatar) { }

    public record ProfileUpdate(String fullName, String department, Integer age) { }

    public ProfileView get(String username) {
        User user = account(username);
        long count = publications.findAll().stream().filter(p -> p.getAuthor().getId().equals(user.getId())).count();
        return view(user, count);
    }

    public ProfileView update(String username, ProfileUpdate update) {
        User user = account(username);
        user.setFullName(trimToNull(update.fullName()));
        user.setDepartment(trimToNull(update.department()));
        user.setAge(normalizeAge(update.age()));
        long count = publications.findAll().stream().filter(p -> p.getAuthor().getId().equals(user.getId())).count();
        return view(users.save(user), count);
    }

    public List<Publication> owned(String username) {
        User user = account(username);
        return publications.findAll().stream().filter(p -> p.getAuthor().getId().equals(user.getId())).toList();
    }

    private User account(String username) {
        return users.findByUsername(username).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    private ProfileView view(User user, long count) {
        boolean hasAvatar = user.getAvatarStoredFileName() != null && !user.getAvatarStoredFileName().isBlank();
        return new ProfileView(user.getId(), user.getUsername(), user.getRole(), user.getFullName(),
                user.getDepartment(), user.getAge(), user.isEnabled(), count, hasAvatar);
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static Integer normalizeAge(Integer age) {
        if (age == null) return null;
        if (age < 14 || age > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Возраст должен быть от 14 до 100.");
        }
        return age;
    }
}
