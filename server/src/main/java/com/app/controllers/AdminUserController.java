package com.app.controllers;

import com.app.services.AdminUserService;
import com.app.services.AdminUserService.UserCreate;
import com.app.services.AdminUserService.UserUpdate;
import com.app.services.AdminUserService.UserView;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {
    private final AdminUserService users;

    public AdminUserController(AdminUserService users) { this.users = users; }

    @GetMapping
    public List<UserView> list() { return users.list(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserView create(@RequestBody UserCreate create) { return users.create(create); }

    @PutMapping("/{id}")
    public UserView update(@PathVariable Long id, @RequestBody UserUpdate update, Principal actor) {
        return users.update(id, update, actor.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, Principal actor) {
        users.delete(id, actor.getName());
    }
}
