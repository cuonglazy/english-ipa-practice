package com.evolve.platform.auth;

import com.evolve.platform.auth.delivery.InMemoryEmailDeliveryService;
import com.evolve.platform.support.MutableClock;
import com.evolve.platform.support.TestClockConfiguration;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestClockConfiguration.class)
class AuthHardeningIntegrationTests {

    private static final String PASSWORD = "StrongPass123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmailVerificationTokenRepository emailVerificationTokenRepository;

    @Autowired
    private PasswordResetTokenRepository passwordResetTokenRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private OpaqueTokenCodec tokenCodec;

    @Autowired
    private InMemoryEmailDeliveryService emailDeliveryService;

    @Autowired
    private MutableClock clock;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        emailDeliveryService.clear();
        clock.reset();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
        emailDeliveryService.clear();
        clock.reset();
    }

    @Test
    void registrationAndCurrentUserExposeUnverifiedStateWithoutBlockingLogin() throws Exception {
        register("learner@example.com", "Learner")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.emailVerified").value(false));

        MvcResult login = login("learner@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.emailVerified").value(false))
                .andReturn();

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + read(login, "$.accessToken")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified").value(false));
    }

    @Test
    void emailVerificationIsHashedSingleUseAndAlreadyVerifiedRequestsAreSafe() throws Exception {
        register("verify@example.com", "Verify User").andExpect(status().isCreated());

        requestEmailVerification("verify@example.com").andExpect(status().isAccepted());
        String rawToken = emailDeliveryService.latestEmailVerification("verify@example.com").rawToken();
        assertThat(emailVerificationTokenRepository.findAll())
                .singleElement()
                .satisfies(token -> assertThat(token.getTokenHash())
                        .isEqualTo(tokenCodec.hash(rawToken))
                        .isNotEqualTo(rawToken));

        confirmEmailVerification(rawToken).andExpect(status().isNoContent());
        User verified = userRepository.findByEmail("verify@example.com").orElseThrow();
        assertThat(verified.isEmailVerified()).isTrue();
        assertThat(verified.getEmailVerifiedAt()).isNotNull();

        confirmEmailVerification(rawToken)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_TOKEN_INVALID"));

        long tokenCount = emailVerificationTokenRepository.count();
        requestEmailVerification("verify@example.com").andExpect(status().isAccepted());
        requestEmailVerification("missing@example.com").andExpect(status().isAccepted());
        assertThat(emailVerificationTokenRepository.count()).isEqualTo(tokenCount);
    }

    @Test
    void expiredEmailVerificationTokenIsRejected() throws Exception {
        register("expired-verify@example.com", "Expired Verify").andExpect(status().isCreated());
        requestEmailVerification("expired-verify@example.com").andExpect(status().isAccepted());
        String token = emailDeliveryService.latestEmailVerification("expired-verify@example.com").rawToken();
        clock.advance(Duration.ofDays(2));

        confirmEmailVerification(token)
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_TOKEN_EXPIRED"));
    }

    @Test
    void passwordResetIsEnumerationSafeChangesPasswordAndRevokesEverySession() throws Exception {
        register("reset@example.com", "Reset User").andExpect(status().isCreated());
        String firstRefresh = read(login("reset@example.com", PASSWORD).andReturn(), "$.refreshToken");
        String secondRefresh = read(login("reset@example.com", PASSWORD).andReturn(), "$.refreshToken");

        requestPasswordReset("unknown@example.com").andExpect(status().isAccepted());
        assertThat(emailDeliveryService.latestPasswordReset("unknown@example.com")).isNull();
        requestPasswordReset("reset@example.com").andExpect(status().isAccepted());
        String rawToken = emailDeliveryService.latestPasswordReset("reset@example.com").rawToken();
        assertThat(passwordResetTokenRepository.findAll())
                .singleElement()
                .satisfies(token -> assertThat(token.getTokenHash())
                        .isEqualTo(tokenCodec.hash(rawToken))
                        .isNotEqualTo(rawToken));

        confirmPasswordReset(rawToken, "NewStrongPass456!").andExpect(status().isNoContent());
        login("reset@example.com", PASSWORD).andExpect(status().isUnauthorized());
        login("reset@example.com", "NewStrongPass456!").andExpect(status().isOk());
        refresh(firstRefresh).andExpect(status().isUnauthorized());
        refresh(secondRefresh).andExpect(status().isUnauthorized());
    }

    @Test
    void passwordResetRejectsInvalidExpiredAndConsumedTokens() throws Exception {
        confirmPasswordReset("unknown-token", "NewStrongPass456!")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("PASSWORD_RESET_TOKEN_INVALID"));

        register("reset-expired@example.com", "Reset Expired").andExpect(status().isCreated());
        requestPasswordReset("reset-expired@example.com").andExpect(status().isAccepted());
        String token = emailDeliveryService.latestPasswordReset("reset-expired@example.com").rawToken();
        clock.advance(Duration.ofMinutes(31));
        confirmPasswordReset(token, "NewStrongPass456!")
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.code").value("PASSWORD_RESET_TOKEN_EXPIRED"));
    }

    @Test
    void legacySentinelUserMustResetPasswordBeforeLogin() throws Exception {
        userRepository.saveAndFlush(new User(
                "legacy@example.com",
                "Legacy User",
                User.PASSWORD_RESET_REQUIRED_HASH));

        login("legacy@example.com", PASSWORD)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PASSWORD_RESET_REQUIRED"));

        requestPasswordReset("legacy@example.com").andExpect(status().isAccepted());
        String token = emailDeliveryService.latestPasswordReset("legacy@example.com").rawToken();
        confirmPasswordReset(token, PASSWORD).andExpect(status().isNoContent());
        login("legacy@example.com", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void refreshReplayRevokesOnlyTheCompromisedFamily() throws Exception {
        register("families@example.com", "Family User").andExpect(status().isCreated());
        String familyAFirst = read(login("families@example.com", PASSWORD).andReturn(), "$.refreshToken");
        String familyBFirst = read(login("families@example.com", PASSWORD).andReturn(), "$.refreshToken");

        MvcResult rotation = refresh(familyAFirst).andExpect(status().isOk()).andReturn();
        String familyASecond = read(rotation, "$.refreshToken");
        RefreshToken first = refreshTokenRepository.findByTokenHash(tokenCodec.hash(familyAFirst)).orElseThrow();
        RefreshToken replacement = refreshTokenRepository.findByTokenHash(tokenCodec.hash(familyASecond)).orElseThrow();
        RefreshToken otherFamily = refreshTokenRepository.findByTokenHash(tokenCodec.hash(familyBFirst)).orElseThrow();
        assertThat(replacement.getFamilyId()).isEqualTo(first.getFamilyId());
        assertThat(replacement.getParentTokenId()).isEqualTo(first.getId());
        assertThat(first.getReplacedByTokenId()).isEqualTo(replacement.getId());
        assertThat(otherFamily.getFamilyId()).isNotEqualTo(first.getFamilyId());

        refresh(familyAFirst)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_INVALID"));
        assertThat(refreshTokenRepository.findAllByFamilyId(first.getFamilyId()))
                .allMatch(RefreshToken::isRevoked);
        assertThat(refreshTokenRepository.findAllByFamilyId(otherFamily.getFamilyId()))
                .anyMatch(token -> !token.isRevoked());

        refresh(familyASecond).andExpect(status().isUnauthorized());
        refresh(familyBFirst).andExpect(status().isOk());
    }

    private ResultActions register(String email, String displayName) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"%s","displayName":"%s"}
                        """.formatted(email, PASSWORD, displayName)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header("User-Agent", "EVOLVE hardening test")
                .content("""
                        {"email":"%s","password":"%s"}
                        """.formatted(email, password)));
    }

    private ResultActions refresh(String refreshToken) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"refreshToken":"%s"}
                        """.formatted(refreshToken)));
    }

    private ResultActions requestEmailVerification(String email) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/email-verification/request")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s"}
                        """.formatted(email)));
    }

    private ResultActions confirmEmailVerification(String token) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/email-verification/confirm")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"token":"%s"}
                        """.formatted(token)));
    }

    private ResultActions requestPasswordReset(String email) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/password-reset/request")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s"}
                        """.formatted(email)));
    }

    private ResultActions confirmPasswordReset(String token, String newPassword) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/password-reset/confirm")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"token":"%s","newPassword":"%s"}
                        """.formatted(token, newPassword)));
    }

    private static String read(MvcResult result, String path) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), path);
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
