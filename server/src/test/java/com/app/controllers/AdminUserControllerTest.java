package com.app.controllers;

import com.app.models.Publication;
import com.app.models.User;
import com.app.repositories.PublicationRepository;
import com.app.repositories.UserRepository;
import com.app.security.JwtAuthenticationFilter;
import com.app.security.JwtService;
import com.app.security.SecurityConfig;
import com.app.services.AdminUserService;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AdminUserController.class)
@Import({AdminUserService.class, SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class AdminUserControllerTest {
    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwt;
    @Autowired private PasswordEncoder passwords;
    @MockitoBean private UserRepository users;
    @MockitoBean private PublicationRepository publications;
    private User admin;
    private User employee;

    @BeforeEach
    void setup() {
        admin = account(1L, "admin", "ADMIN");
        employee = account(2L, "employee", "USER");
        employee.setFullName("Иван Иванов");
        employee.setDepartment("Программная инженерия");
        employee.setAge(30);
        when(users.findByUsername("admin")).thenReturn(Optional.of(admin));
        when(users.findByUsername("employee")).thenReturn(Optional.of(employee));
        when(users.findById(1L)).thenReturn(Optional.of(admin));
        when(users.findById(2L)).thenReturn(Optional.of(employee));
        when(users.findAll()).thenReturn(List.of(admin, employee));
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
        when(users.saveAndFlush(any(User.class))).thenAnswer(call -> {
            User saved = call.getArgument(0);
            saved.setId(3L);
            return saved;
        });
    }

    @Test
    void listsUsersForAdminOnly() throws Exception {
        mvc.perform(get("/api/admin/users").header("Authorization", token("admin")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value("admin"))
                .andExpect(jsonPath("$[1].fullName").value("Иван Иванов"))
                .andExpect(jsonPath("$[1].password").doesNotExist());
        mvc.perform(get("/api/admin/users").header("Authorization", token("employee")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
    }

    @Test
    void createsUserWithHashAndSelectedRole() throws Exception {
        mvc.perform(post("/api/admin/users").header("Authorization", token("admin"))
                        .contentType("application/json")
                        .content("""
                                {"username":"new.user","password":"password123","role":"ADMIN",
                                "fullName":"Новый Пользователь","department":"Экономика и управление","age":25,"enabled":true}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("new.user"))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.department").value("Экономика и управление"))
                .andExpect(jsonPath("$.password").doesNotExist());
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users).saveAndFlush(saved.capture());
        assertTrue(passwords.matches("password123", saved.getValue().getPassword()));
    }

    @Test
    void updatesProfileRoleAndRejectsSelfDisable() throws Exception {
        mvc.perform(put("/api/admin/users/2").header("Authorization", token("admin"))
                        .contentType("application/json")
                        .content("""
                                {"fullName":"Пётр Петров","department":"Информационные системы","age":41,"role":"ADMIN","enabled":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Пётр Петров"))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.age").value(41));
        mvc.perform(put("/api/admin/users/1").header("Authorization", token("admin"))
                        .contentType("application/json")
                        .content("{\"enabled\":false}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deletesUserAndOwnedPublicationsButNotSelf() throws Exception {
        Publication owned = new Publication();
        owned.setId(10L);
        owned.setAuthor(employee);
        when(publications.findByAuthorId(2L)).thenReturn(List.of(owned));
        mvc.perform(delete("/api/admin/users/2").header("Authorization", token("admin")))
                .andExpect(status().isNoContent());
        verify(publications).deleteAll(List.of(owned));
        verify(users).delete(employee);

        mvc.perform(delete("/api/admin/users/1").header("Authorization", token("admin")))
                .andExpect(status().isBadRequest());
        verify(users, never()).delete(admin);
    }

    @Test
    void rejectsDuplicateAndInvalidCreate() throws Exception {
        when(users.existsByUsername("employee")).thenReturn(true);
        mvc.perform(post("/api/admin/users").header("Authorization", token("admin"))
                        .contentType("application/json")
                        .content("{\"username\":\"employee\",\"password\":\"password123\",\"role\":\"USER\"}"))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/admin/users").header("Authorization", token("admin"))
                        .contentType("application/json")
                        .content("{\"username\":\"ab\",\"password\":\"password123\",\"role\":\"USER\"}"))
                .andExpect(status().isBadRequest());
        assertEquals("USER", employee.getRole());
    }

    private String token(String username) {
        return "Bearer " + jwt.generate(username);
    }

    private static User account(Long id, String name, String role) {
        User user = new User();
        user.setId(id);
        user.setUsername(name);
        user.setRole(role);
        user.setPassword("hash");
        user.setEnabled(true);
        return user;
    }
}
