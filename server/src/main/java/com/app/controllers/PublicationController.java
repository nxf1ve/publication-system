package com.app.controllers;

import com.app.models.PublicationRequest;
import com.app.services.PublicationCatalogService;
import com.app.services.PublicationCatalogService.PageView;
import com.app.services.PublicationCatalogService.View;
import com.app.services.PublicationFileService;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/publications")
public class PublicationController {
    private final PublicationCatalogService service;
    private final PublicationFileService files;

    public PublicationController(PublicationCatalogService service, PublicationFileService files) {
        this.service = service;
        this.files = files;
    }

    @GetMapping
    public PageView all(@RequestParam(required = false) String q,
                        @RequestParam(required = false) Integer year,
                        @RequestParam(required = false) String author,
                        @RequestParam(required = false) String type,
                        @RequestParam(required = false) String department,
                        @RequestParam(defaultValue = "0") int page,
                        @RequestParam(defaultValue = "12") int size) {
        return service.search(q, year, author, type, department, page, size);
    }

    @GetMapping("/{id}")
    public View one(@PathVariable Long id) { return service.one(id); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public View create(@Valid @RequestBody PublicationRequest request, Principal user) {
        return service.create(request, user.getName());
    }

    @PutMapping("/{id}")
    public View update(@PathVariable Long id, @Valid @RequestBody PublicationRequest request, Principal user) {
        return service.update(id, request, user.getName());
    }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, Principal user) { service.delete(id, user.getName()); }

    @PostMapping(path = "/{id}/file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public View upload(@PathVariable Long id, @RequestParam("file") MultipartFile file, Principal user) {
        return files.store(id, file, user.getName());
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> download(@PathVariable Long id) {
        PublicationFileService.StoredFile stored = files.load(id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + stored.fileName() + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(stored.resource());
    }
}
