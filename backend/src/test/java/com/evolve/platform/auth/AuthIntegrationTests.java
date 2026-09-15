package com.evolve.platform.auth;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationAuthorizationService;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRepository;
import com.evolve.platform.organization.OrganizationRole;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(AuthIntegrationTests.MutableClockConfiguration.class)
class AuthIntegrationTests {

    private static final String PASSWORD = "StrongPass123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrganizationRepository organizationRepository;

    @Autowired
    private OrganizationMembershipRepository membershipRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private PasswordService passwordService;

    @Autowired
    private OrganizationAuthorizationService organizationAuthorization;

    @Autowired
    private JwtEncoder jwtEncoder;

    @Autowired
    private MutableClock clock;

    @BeforeEach
    void cleanDatabase() {
        refreshTokenRepository.deleteAll();
        membershipRepository.deleteAll();
        organizationRepository.deleteAll();
        userRepository.deleteAll();
        clock.reset();
    }

    @Test
    void registrationNormalizesEmailAndStoresOnlyPasswordHash() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson("  Learner@Example.COM  ", "Lan Anh")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("learner@example.com"))
                .andExpect(jsonPath("$.displayName").value("Lan Anh"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        User stored = userRepository.findByEmail("learner@example.com").orElseThrow();
        assertThat(stored.getPasswordHash()).isNotEqualTo(PASSWORD);
        assertThat(passwordService.matches(PASSWORD, stored.getPasswordHash())).isTrue();
        assertThat(refreshTokenRepository.count()).isZero();
        assertThat(membershipRepository.count()).isZero();
    }

    @Test
    void registrationRejectsInvalidInputAndDuplicateNormalizedEmail() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson("not-an-email", "L")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.displayName").exists());

        register("First@Example.com", "First User");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson("first@example.COM", "Another User")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));
    }

    @Test
    void loginReturnsJwtAndHashedRefreshToken() throws Exception {
        register("login@example.com", "Login User");

        MvcResult result = login("LOGIN@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresIn").value(900))
                .andExpect(jsonPath("$.user.email").value("login@example.com"))
                .andReturn();

        String accessToken = read(result, "$.accessToken");
        String rawRefreshToken = read(result, "$.refreshToken");
        assertThat(accessToken).isNotBlank();
        assertThat(rawRefreshToken).isNotBlank();

        RefreshToken stored = refreshTokenRepository.findAll().getFirst();
        assertThat(stored.getTokenHash())
                .hasSize(64)
                .isNotEqualTo(rawRefreshToken);
    }

    @Test
    void loginUsesSameSafeErrorForWrongPasswordAndUnknownUser() throws Exception {
        register("known@example.com", "Known User");

        login("known@example.com", "Incorrect123!")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        login("missing@example.com", "Incorrect123!")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void validJwtReturnsCurrentUserAndLiveOrganizationMemberships() throws Exception {
        register("member@example.com", "Member User");
        User user = userRepository.findByEmail("member@example.com").orElseThrow();
        Organization organization = organizationRepository.save(
                new Organization("EVOLVE Hanoi", "evolve-hanoi"));
        membershipRepository.save(new OrganizationMembership(
                organization,
                user,
                OrganizationRole.TEACHER));
        String accessToken = read(login("member@example.com", PASSWORD).andReturn(), "$.accessToken");

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(user.getId().toString()))
                .andExpect(jsonPath("$.email").value("member@example.com"))
                .andExpect(jsonPath("$.organizationMemberships[0].organizationId")
                        .value(organization.getId().toString()))
                .andExpect(jsonPath("$.organizationMemberships[0].organizationName")
                        .value("EVOLVE Hanoi"))
                .andExpect(jsonPath("$.organizationMemberships[0].role").value("TEACHER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void currentUserRejectsMissingInvalidAndExpiredAccessTokens() throws Exception {
        mockMvc.perform(get("/api/v1/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        Instant now = Instant.now();
        JwtClaimsSet expiredClaims = JwtClaimsSet.builder()
                .issuer(JwtService.ISSUER)
                .subject(UUID.randomUUID().toString())
                .issuedAt(now.minus(Duration.ofMinutes(10)))
                .expiresAt(now.minus(Duration.ofMinutes(5)))
                .build();
        String expiredToken = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).type("JWT").build(),
                expiredClaims)).getTokenValue();

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void refreshRotatesTokenAndPreviousTokenCannotBeReused() throws Exception {
        register("rotate@example.com", "Rotate User");
        String firstRefresh = read(login("rotate@example.com", PASSWORD).andReturn(), "$.refreshToken");

        MvcResult rotation = refresh(firstRefresh)
                .andExpect(status().isOk())
                .andReturn();
        String secondRefresh = read(rotation, "$.refreshToken");
        assertThat(secondRefresh).isNotEqualTo(firstRefresh);
        assertThat(refreshTokenRepository.findAll())
                .hasSize(2)
                .anyMatch(RefreshToken::isRevoked)
                .anyMatch(token -> !token.isRevoked());

        refresh(firstRefresh)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_INVALID"));

        refresh(secondRefresh)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_INVALID"));
    }

    @Test
    void expiredRefreshTokenIsRejected() throws Exception {
        register("expired@example.com", "Expired User");
        String refreshToken = read(login("expired@example.com", PASSWORD).andReturn(), "$.refreshToken");
        clock.advance(Duration.ofDays(31));

        refresh(refreshToken)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_EXPIRED"));
    }

    @Test
    void logoutRevokesRefreshTokenAndIsIdempotent() throws Exception {
        register("logout@example.com", "Logout User");
        String refreshToken = read(login("logout@example.com", PASSWORD).andReturn(), "$.refreshToken");

        logout(refreshToken).andExpect(status().isNoContent());
        logout(refreshToken).andExpect(status().isNoContent());

        assertThat(refreshTokenRepository.findAll())
                .singleElement()
                .satisfies(stored -> assertThat(stored.isRevoked()).isTrue());
        refresh(refreshToken)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_INVALID"));
    }

    @Test
    void corsAllowsConfiguredOriginAndRejectsUnknownOrigin() throws Exception {
        mockMvc.perform(options("/api/v1/auth/login")
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isOk())
                .andExpect(result -> assertThat(result.getResponse().getHeader("Access-Control-Allow-Origin"))
                        .isEqualTo("http://localhost:3000"))
                .andExpect(result -> assertThat(result.getResponse().getHeader("Access-Control-Allow-Credentials"))
                        .isEqualTo("true"));

        mockMvc.perform(options("/api/v1/auth/login")
                        .header("Origin", "https://untrusted.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
    }

    @Test
    void organizationAuthorizationChecksMembershipAndRoleFromDatabase() {
        Organization allowedOrganization = organizationRepository.save(
                new Organization("Allowed Center", "allowed-center"));
        Organization otherOrganization = organizationRepository.save(
                new Organization("Other Center", "other-center"));
        User owner = member(allowedOrganization, "owner@example.com", OrganizationRole.OWNER);
        User admin = member(allowedOrganization, "admin@example.com", OrganizationRole.ADMIN);
        User teacher = member(allowedOrganization, "teacher@example.com", OrganizationRole.TEACHER);
        User student = member(allowedOrganization, "student@example.com", OrganizationRole.STUDENT);

        assertThatCode(() -> organizationAuthorization.requireAdministration(
                allowedOrganization.getId(), owner.getId())).doesNotThrowAnyException();
        assertThatCode(() -> organizationAuthorization.requireAdministration(
                allowedOrganization.getId(), admin.getId())).doesNotThrowAnyException();
        assertThatCode(() -> organizationAuthorization.requireTeachingAccess(
                allowedOrganization.getId(), teacher.getId())).doesNotThrowAnyException();
        assertThatCode(() -> organizationAuthorization.requireLearningAccess(
                allowedOrganization.getId(), student.getId())).doesNotThrowAnyException();

        assertForbidden(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE, () ->
                organizationAuthorization.requireAdministration(allowedOrganization.getId(), teacher.getId()));
        assertForbidden(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE, () ->
                organizationAuthorization.requireTeachingAccess(allowedOrganization.getId(), student.getId()));
        assertForbidden(ApiErrorCode.FORBIDDEN, () ->
                organizationAuthorization.requireMembership(otherOrganization.getId(), owner.getId()));
    }

    private User member(Organization organization, String email, OrganizationRole role) {
        User user = userRepository.save(new User(email, email, "!TEST_CREDENTIALS_DISABLED!"));
        membershipRepository.save(new OrganizationMembership(organization, user, role));
        return user;
    }

    private void assertForbidden(ApiErrorCode expectedCode, Runnable action) {
        assertThatThrownBy(action::run)
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(expectedCode));
    }

    private void register(String email, String displayName) throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson(email, displayName)))
                .andExpect(status().isCreated());
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header("User-Agent", "EVOLVE test client")
                .content("""
                        {"email":"%s","password":"%s"}
                        """.formatted(email, password)));
    }

    private ResultActions refresh(String refreshToken) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .header("User-Agent", "EVOLVE test client")
                .content("""
                        {"refreshToken":"%s"}
                        """.formatted(refreshToken)));
    }

    private ResultActions logout(String refreshToken) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/logout")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"refreshToken":"%s"}
                        """.formatted(refreshToken)));
    }

    private String registerJson(String email, String displayName) {
        return """
                {"email":"%s","password":"%s","displayName":"%s"}
                """.formatted(email, PASSWORD, displayName);
    }

    private String read(MvcResult result, String path) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), path);
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class MutableClockConfiguration {

        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }
    }

    static class MutableClock extends Clock {

        private final AtomicReference<Instant> instant = new AtomicReference<>(Instant.now());

        void reset() {
            instant.set(Instant.now());
        }

        void advance(Duration duration) {
            instant.updateAndGet(value -> value.plus(duration));
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.fixed(instant(), zone);
        }

        @Override
        public Instant instant() {
            return instant.get();
        }
    }
}
