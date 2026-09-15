package com.evolve.platform.classroom;

import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.classroom.dto.MyClassroomResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users/me/classes")
public class CurrentUserClassroomController {

    private final ClassroomService classroomService;

    public CurrentUserClassroomController(ClassroomService classroomService) {
        this.classroomService = classroomService;
    }

    @GetMapping
    public List<MyClassroomResponse> myClasses(@AuthenticationPrincipal Jwt jwt) {
        return classroomService.myClasses(AuthenticatedUser.from(jwt).userId());
    }
}
