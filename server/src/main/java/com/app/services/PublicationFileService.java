package com.app.services;

import com.app.models.Publication;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class PublicationFileService {
    private static final long MAX_BYTES = 10 * 1024 * 1024;
    private static final Set<String> ALLOWED = Set.of("pdf", "doc", "docx", "txt", "odt");

    private final PublicationCatalogService catalog;
    private final Path uploadDir;

    public PublicationFileService(PublicationCatalogService catalog,
                                  @Value("${app.upload-dir:uploads}") String uploadDir) throws IOException {
        this.catalog = catalog;
        this.uploadDir = Path.of(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(this.uploadDir);
    }

    public record StoredFile(String fileName, Resource resource) { }

    public PublicationCatalogService.View store(Long id, MultipartFile file, String username) {
        if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is required");
        if (file.getSize() > MAX_BYTES) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File exceeds 10 MB");
        String original = safeName(file.getOriginalFilename());
        String ext = extension(original);
        if (!ALLOWED.contains(ext)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported file type");
        String stored = UUID.randomUUID() + "." + ext;
        try {
            Files.write(uploadDir.resolve(stored), file.getBytes());
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Cannot store file");
        }
        Publication existing = catalog.find(id);
        if (existing.getStoredFileName() != null) {
            try { Files.deleteIfExists(uploadDir.resolve(existing.getStoredFileName())); } catch (IOException ignored) { }
        }
        return catalog.attachFile(id, username, original, stored);
    }

    public StoredFile load(Long id) {
        Publication publication = catalog.find(id);
        if (publication.getStoredFileName() == null || publication.getFileName() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found");
        }
        Path path = uploadDir.resolve(publication.getStoredFileName()).normalize();
        if (!path.startsWith(uploadDir) || !Files.exists(path)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found");
        }
        return new StoredFile(publication.getFileName(), new FileSystemResource(path));
    }

    private static String safeName(String name) {
        if (name == null || name.isBlank()) return "document.pdf";
        String cleaned = Path.of(name).getFileName().toString().replaceAll("[\\\\/]+", "_");
        return cleaned.isBlank() ? "document.pdf" : cleaned;
    }

    private static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
}
