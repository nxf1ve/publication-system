package com.app.controllers;

import com.app.services.ProfileAvatarService;
import com.app.services.ProfileAvatarService.StoredAvatar;
import com.app.services.ProfileService;
import com.app.services.ProfileService.ProfileUpdate;
import com.app.services.ProfileService.ProfileView;
import java.security.Principal;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final ProfileService profiles;
    private final ProfileAvatarService avatars;

    public ProfileController(ProfileService profiles, ProfileAvatarService avatars) {
        this.profiles = profiles;
        this.avatars = avatars;
    }

    @GetMapping
    public ProfileView get(Principal user) { return profiles.get(user.getName()); }

    @PutMapping
    public ProfileView update(@RequestBody ProfileUpdate update, Principal user) {
        return profiles.update(user.getName(), update);
    }

    @PostMapping(path = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileView uploadAvatar(@RequestParam("file") MultipartFile file, Principal user) {
        avatars.store(user.getName(), file);
        return profiles.get(user.getName());
    }

    @GetMapping("/avatar")
    public ResponseEntity<Resource> downloadAvatar(Principal user) {
        StoredAvatar stored = avatars.load(user.getName());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + stored.fileName() + "\"")
                .contentType(stored.contentType())
                .body(stored.resource());
    }

    @DeleteMapping("/avatar")
    @ResponseStatus(HttpStatus.OK)
    public ProfileView deleteAvatar(Principal user) {
        avatars.remove(user.getName());
        return profiles.get(user.getName());
    }
}
