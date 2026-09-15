package com.evolve.platform.auth;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "evolve.auth.cookie-secure=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BrowserAuthIntegrationTests {

    private static final String EMAIL = "portal@example.com";
    private static final String PASSWORD = "StrongPass123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private OpaqueTokenCodec tokenCodec;

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();
        register();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    @Test
    void browserLoginSetsProtectedRefreshCookieWithoutSerializingIt() throws Exception {
        MvcResult result = browserLogin(PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.email").value(EMAIL))
                .andExpect(jsonPath("$.refreshToken").doesNotExist())
                .andExpect(header().string(HttpHeaders.SET_COOKIE,
                        org.hamcrest.Matchers.allOf(
                                org.hamcrest.Matchers.containsString("HttpOnly"),
                                org.hamcrest.Matchers.containsString("Secure"),
                                org.hamcrest.Matchers.containsString("SameSite=Lax"),
                                org.hamcrest.Matchers.containsString("Path=/api/v1/auth/browser"))))
                .andReturn();

        Cookie cookie = requiredCookie(result);
        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.getSecure()).isTrue();
        assertThat(cookie.getMaxAge()).isPositive();
        assertThat(refreshTokenRepository.findByTokenHash(tokenCodec.hash(cookie.getValue())))
                .isPresent();
    }

    @Test
    void browserLoginRejectsInvalidCredentialsWithoutCreatingCookie() throws Exception {
        browserLogin("WrongPass123!")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
        assertThat(refreshTokenRepository.count()).isZero();
    }

    @Test
    void browserRefreshReadsCookieRotatesTokenAndRejectsTheConsumedToken() throws Exception {
        Cookie first = requiredCookie(browserLogin(PASSWORD).andReturn());

        MvcResult rotation = mockMvc.perform(post("/api/v1/auth/browser/refresh")
                        .cookie(first)
                        .header(HttpHeaders.USER_AGENT, "EVOLVE portal test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").doesNotExist())
                .andReturn();

        Cookie replacement = requiredCookie(rotation);
        assertThat(replacement.getValue()).isNotEqualTo(first.getValue());
        RefreshToken consumed = refreshTokenRepository
                .findByTokenHash(tokenCodec.hash(first.getValue())).orElseThrow();
        RefreshToken active = refreshTokenRepository
                .findByTokenHash(tokenCodec.hash(replacement.getValue())).orElseThrow();
        assertThat(consumed.isRevoked()).isTrue();
        assertThat(consumed.getReplacedByTokenId()).isEqualTo(active.getId());
        assertThat(active.isRevoked()).isFalse();

        mockMvc.perform(post("/api/v1/auth/browser/refresh").cookie(first))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_INVALID"));
        assertThat(refreshTokenRepository.findAllByFamilyId(active.getFamilyId()))
                .allMatch(RefreshToken::isRevoked);
    }

    @Test
    void browserRefreshWithoutCookieIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/v1/auth/browser/refresh"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_INVALID"));
    }

    @Test
    void browserLogoutRevokesTokenClearsCookieAndRemainsIdempotent() throws Exception {
        Cookie session = requiredCookie(browserLogin(PASSWORD).andReturn());

        MvcResult logout = mockMvc.perform(post("/api/v1/auth/browser/logout").cookie(session))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE,
                        org.hamcrest.Matchers.containsString("Max-Age=0")))
                .andReturn();
        assertThat(requiredCookie(logout).getMaxAge()).isZero();
        assertThat(refreshTokenRepository.findByTokenHash(tokenCodec.hash(session.getValue())))
                .get().extracting(RefreshToken::isRevoked).isEqualTo(true);

        mockMvc.perform(post("/api/v1/auth/browser/logout").cookie(session))
                .andExpect(status().isNoContent());
        mockMvc.perform(post("/api/v1/auth/browser/logout"))
                .andExpect(status().isNoContent());
    }

    @Test
    void browserAuthCorsAllowsConfiguredCredentialedOriginAndRejectsUnknownOrigin() throws Exception {
        mockMvc.perform(options("/api/v1/auth/browser/login")
                        .header(HttpHeaders.ORIGIN, "http://localhost:3001")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:3001"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));

        mockMvc.perform(options("/api/v1/auth/browser/login")
                        .header(HttpHeaders.ORIGIN, "https://untrusted.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden());
    }

    private org.springframework.test.web.servlet.ResultActions browserLogin(String password) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/browser/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.USER_AGENT, "EVOLVE portal test")
                .content("""
                        {"email":"%s","password":"%s"}
                        """.formatted(EMAIL, password)));
    }

    private void register() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s","displayName":"Portal User"}
                                """.formatted(EMAIL, PASSWORD)))
                .andExpect(status().isCreated());
    }

    private static Cookie requiredCookie(MvcResult result) {
        Cookie cookie = result.getResponse().getCookie(BrowserRefreshCookie.NAME);
        assertThat(cookie).isNotNull();
        return cookie;
    }

    private void cleanDatabase() {
        List.of(
                "organization_invitations",
                "password_reset_tokens",
                "email_verification_tokens",
                "refresh_tokens",
                "attendance_records",
                "attendance_session_students",
                "attendance_sessions",
                "class_members",
                "classes",
                "organization_memberships",
                "organizations",
                "users").forEach(table -> jdbcTemplate.update("DELETE FROM " + table));
    }
}
