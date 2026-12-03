package com.app.controllers;

import com.app.services.AnalyticsService;
import com.app.services.AnalyticsService.DepartmentAnalytics;
import com.app.services.AnalyticsService.PersonalAnalytics;
import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {
    private final AnalyticsService analytics;

    public AnalyticsController(AnalyticsService analytics) { this.analytics = analytics; }

    @GetMapping("/personal")
    public PersonalAnalytics personal(Principal user,
                                      @RequestParam(required = false) Integer fromYear,
                                      @RequestParam(required = false) Integer toYear,
                                      @RequestParam(required = false) String type) {
        return analytics.personal(user.getName(), fromYear, toYear, type);
    }

    @GetMapping("/departments")
    public DepartmentAnalytics departments(@RequestParam(required = false) Integer fromYear,
                                           @RequestParam(required = false) Integer toYear,
                                           @RequestParam(required = false) String type,
                                           @RequestParam(required = false) String department,
                                           @RequestParam(required = false) String author) {
        return analytics.departments(fromYear, toYear, type, department, author);
    }
}
