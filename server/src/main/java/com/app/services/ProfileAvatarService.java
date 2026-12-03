package com.app.services;

import com.app.models.User;
import com.app.repositories.UserRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class ProfileAvatarService {
    private static final long MAX_BYTES = 2 * 1024 * 1024;
    private static final Set<String> ALLOWED = Set.of("jpg", "jpeg", "png", "webp", "gif");
    private static final Map<String, MediaType> MEDIA_TYPES = Map.of(
            "jpg", MediaType.IMAGE_JPEG,
            "jpeg", MediaType.IMAGE_JPEG,
            "png", MediaType.IMAGE_PNG,
            "webp", MediaType.parseMediaType("image/webp"),
            "gif", MediaType.IMAGE_GIF);

    private final UserRepository users;
    private final Path avatarDir;

    public ProfileAvatarService(UserRepository users,
                                @Value("${app.upload-dir:uploads}") String uploadDir) throws IOException {
        this.users = users;
        this.avatarDir = Path.of(uploadDir).toAbsolutePath().normalize().resolve("avatars");
        Files.createDirectories(this.avatarDir);
    }

    public record StoredAvatar(String fileName, Resource resource, MediaType contentType) { }

    public void store(String username, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is required");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Avatar exceeds 2 MB");
        }
        String original = safeName(file.getOriginalFilename());
        String ext = extension(original);
        if (!ALLOWED.contains(ext)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported image type");
        }
        User user = account(username);
        String stored = UUID.randomUUID() + "." + ext;
        try {
            Files.write(avatarDir.resolve(stored), file.getBytes());
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Cannot store avatar");
        }
        deleteStoredFile(user.getAvatarStoredFileName());
        user.setAvatarFileName(original);
        user.setAvatarStoredFileName(stored);
        users.save(user);
    }

    public StoredAvatar load(String username) {
        User user = account(username);
        if (user.getAvatarStoredFileName() == null || user.getAvatarFileName() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Avatar not found");
        }
        Path path = avatarDir.resolve(user.getAvatarStoredFileName()).normalize();
        if (!path.startsWith(avatarDir) || !Files.exists(path)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Avatar not found");
        }
        String ext = extension(user.getAvatarStoredFileName());
        MediaType type = MEDIA_TYPES.getOrDefault(ext, MediaType.APPLICATION_OCTET_STREAM);
        return new StoredAvatar(user.getAvatarFileName(), new FileSystemResource(path), type);
    }

    public void remove(String username) {
        User user = account(username);
        deleteStoredFile(user.getAvatarStoredFileName());
        user.setAvatarFileName(null);
        user.setAvatarStoredFileName(null);
        users.save(user);
    }

    private User account(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    private void deleteStoredFile(String storedName) {
        if (storedName == null || storedName.isBlank()) return;
        try {
            Files.deleteIfExists(avatarDir.resolve(storedName).normalize());
        } catch (IOException ignored) {
        }
    }

    private static String safeName(String name) {
        if (name == null || name.isBlank()) return "avatar.jpg";
        String cleaned = Path.of(name).getFileName().toString().replaceAll("[\\\\/]+", "_");
        return cleaned.isBlank() ? "avatar.jpg" : cleaned;
    }

    private static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
}
