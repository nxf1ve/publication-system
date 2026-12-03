package com.app.services;

import com.app.models.Publication;
import com.app.models.PublicationRequest;
import com.app.models.User;
import com.app.repositories.PublicationRepository;
import com.app.repositories.UserRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class PublicationCatalogService {
    private final PublicationRepository publications;
    private final UserRepository users;

    public PublicationCatalogService(PublicationRepository publications, UserRepository users) {
        this.publications = publications;
        this.users = users;
    }

    public record View(Long id, String title, String authors, Integer year, String type,
                       String department, String owner, String status, Long ownerId, String fileName) { }

    public record PageView(List<View> content, int page, int size, long totalElements, int totalPages) { }

    public PageView search(String q, Integer year, String author, String type, String department, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Specification<Publication> spec = buildSpec(q, year, author, type, department);
        Page<Publication> result = publications.findAll(spec, PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "id")));
        return new PageView(result.map(this::view).getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    public View one(Long id) { return view(find(id)); }

    public View create(PublicationRequest request, String username) {
        Publication publication = new Publication();
        publication.setAuthor(account(username));
        apply(publication, request);
        return view(publications.save(publication));
    }

    public View update(Long id, PublicationRequest request, String username) {
        Publication publication = find(id);
        checkOwner(publication, username);
        apply(publication, request);
        publication.setUpdatedAt(Instant.now());
        return view(publications.save(publication));
    }

    public void delete(Long id, String username) {
        Publication publication = find(id);
        checkOwner(publication, username);
        publications.delete(publication);
    }

    public Publication findOwned(Long id, String username) {
        Publication publication = find(id);
        checkOwner(publication, username);
        return publication;
    }

    public View attachFile(Long id, String username, String originalName, String storedName) {
        Publication publication = findOwned(id, username);
        publication.setFileName(originalName);
        publication.setStoredFileName(storedName);
        publication.setUpdatedAt(Instant.now());
        return view(publications.save(publication));
    }

    public Publication find(Long id) {
        return publications.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private User account(String username) {
        return users.findByUsername(username).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    private void checkOwner(Publication publication, String username) {
        User user = account(username);
        if (!"ADMIN".equals(user.getRole()) && !publication.getAuthor().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private void apply(Publication publication, PublicationRequest request) {
        publication.setTitle(request.title().trim());
        publication.setAuthors(request.authors().trim());
        publication.setYear(request.year());
        publication.setType(request.type());
        publication.setDepartment(request.department());
        publication.setOwner(request.owner().trim());
    }

    private View view(Publication publication) {
        return new View(publication.getId(), publication.getTitle(), publication.getAuthors(), publication.getYear(),
                publication.getType(), publication.getDepartment(), publication.getOwner(), publication.getStatus(),
                publication.getAuthor().getId(), publication.getFileName());
    }

    private Specification<Publication> buildSpec(String q, Integer year, String author, String type, String department) {
        return (root, query, cb) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                String pattern = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("authors")), pattern),
                        cb.like(cb.lower(root.get("owner")), pattern)));
            }
            if (year != null) predicates.add(cb.equal(root.get("year"), year));
            if (author != null && !author.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("authors")), "%" + author.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (type != null && !type.isBlank()) predicates.add(cb.equal(root.get("type"), type));
            if (department != null && !department.isBlank()) predicates.add(cb.equal(root.get("department"), department));
            return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }
}
