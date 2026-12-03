package com.app.services;

import com.app.models.Publication;
import com.app.models.User;
import com.app.repositories.PublicationRepository;
import com.app.repositories.UserRepository;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class AnalyticsService {
    private final PublicationRepository publications;
    private final UserRepository users;

    public AnalyticsService(PublicationRepository publications, UserRepository users) {
        this.publications = publications;
        this.users = users;
    }

    public record NamedCount(String name, long count) { }
    public record PersonalAnalytics(long total, List<NamedCount> byType, List<NamedCount> byYear,
                                    List<NamedCount> byDepartment) { }
    public record DepartmentAnalytics(long total, List<NamedCount> byDepartment, List<NamedCount> byType,
                                      List<NamedCount> byYear, List<NamedCount> byAuthor) { }

    public PersonalAnalytics personal(String username, Integer fromYear, Integer toYear, String type) {
        User user = users.findByUsername(username).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        List<Publication> mine = filter(publications.findAll().stream()
                .filter(p -> p.getAuthor().getId().equals(user.getId())).toList(),
                fromYear, toYear, type, null, null);
        return new PersonalAnalytics(mine.size(), countBy(mine, Publication::getType),
                countBy(mine, p -> String.valueOf(p.getYear())), countBy(mine, Publication::getDepartment));
    }

    public DepartmentAnalytics departments(Integer fromYear, Integer toYear, String type,
                                           String department, String author) {
        List<Publication> all = filter(publications.findAll(), fromYear, toYear, type, department, author);
        return new DepartmentAnalytics(all.size(), countBy(all, Publication::getDepartment),
                countBy(all, Publication::getType), countBy(all, p -> String.valueOf(p.getYear())),
                countBy(all, Publication::getOwner));
    }

    private List<Publication> filter(List<Publication> items, Integer fromYear, Integer toYear,
                                     String type, String department, String author) {
        String typeFilter = blankToNull(type);
        String departmentFilter = blankToNull(department);
        String authorFilter = blankToNull(author);
        if (authorFilter != null) {
            authorFilter = authorFilter.toLowerCase(Locale.ROOT);
        }
        String authorNeedle = authorFilter;
        return items.stream()
                .filter(p -> fromYear == null || (p.getYear() != null && p.getYear() >= fromYear))
                .filter(p -> toYear == null || (p.getYear() != null && p.getYear() <= toYear))
                .filter(p -> typeFilter == null || typeFilter.equals(p.getType()))
                .filter(p -> departmentFilter == null || departmentFilter.equals(p.getDepartment()))
                .filter(p -> authorNeedle == null || matchesAuthor(p, authorNeedle))
                .toList();
    }

    private static boolean matchesAuthor(Publication publication, String needle) {
        String authors = publication.getAuthors();
        String owner = publication.getOwner();
        return (authors != null && authors.toLowerCase(Locale.ROOT).contains(needle))
                || (owner != null && owner.toLowerCase(Locale.ROOT).contains(needle));
    }

    private List<NamedCount> countBy(List<Publication> items, java.util.function.Function<Publication, String> key) {
        Map<String, Long> counts = items.stream()
                .collect(Collectors.groupingBy(p -> {
                    String value = key.apply(p);
                    return value == null || value.isBlank() || "null".equals(value) ? "Не указано" : value;
                }, LinkedHashMap::new, Collectors.counting()));
        return counts.entrySet().stream()
                .map(entry -> new NamedCount(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparing(NamedCount::count).reversed().thenComparing(NamedCount::name))
                .toList();
    }

    private static String blankToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
