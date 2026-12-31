package com.dailysubway.auth.login;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.dailysubway.DailySubwayApplication;
import com.dailysubway.support.IntegrationTest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** 로그인해야 하는 주소는 로그인 전에 401, 뒤에는 (그런 주소가 없으므로) 404 다. */
@IntegrationTest
@ExtendWith(OutputCaptureExtension.class)
class SocialLoginTest {

    private static final FakeProviders PROVIDERS = new FakeProviders();
    private static final String MEMBERS_ONLY = "/api/v1/no-such-path";
    private static final Duration LOGIN_DURATION = Duration.ofDays(30);

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    PostgreSQLContainer postgres;

    @LocalServerPort
    int port;

    Browser browser;

    @DynamicPropertySource
    static void providers(DynamicPropertyRegistry registry) {
        PROVIDERS.register(registry);
    }

    @AfterAll
    static void stop() {
        PROVIDERS.stop();
    }

    @BeforeEach
    void reset() {
        jdbc.execute("truncate member, spring_session cascade");
        PROVIDERS.account = "4012345678";
        PROVIDERS.cancel = false;
        PROVIDERS.calls.clear();
        browser = new Browser(port);
    }

    @Test
    @DisplayName("카카오로 로그인하면 이름이 없는 회원이 생기고 로그인 상태가 된다")
    void kakao() {
        assertThat(browser.get(MEMBERS_ONLY)).satisfies(response -> assertProblem(response, 401, "UNAUTHENTICATED"));

        assertThat(browser.login("kakao")).endsWith("/?login=done");

        assertThat(browser.get(MEMBERS_ONLY).statusCode()).isEqualTo(404);
        assertThat(accounts()).containsExactly(Map.of("provider", "KAKAO", "provider_user_id", "4012345678"));
        assertThat(jdbc.queryForObject("select name from member", String.class)).isNull();
    }

    @Test
    @DisplayName("구글로 로그인하면 이름이 없는 회원이 생기고 로그인 상태가 된다")
    void google() {
        assertThat(browser.login("google")).endsWith("/?login=done");

        assertThat(browser.get(MEMBERS_ONLY).statusCode()).isEqualTo(404);
        assertThat(accounts()).containsExactly(Map.of("provider", "GOOGLE", "provider_user_id", "4012345678"));
    }

    @Test
    @DisplayName("같은 계정은 같은 회원이고, 공급자가 다르면 번호가 같아도 다른 회원이다")
    void sameAccountSameMember() {
        browser.login("kakao");
        new Browser(port).login("kakao");
        assertThat(count("member")).isEqualTo(1);

        new Browser(port).login("google");
        assertThat(count("member")).isEqualTo(2);
    }

    @Test
    @DisplayName("공급자에게 이메일과 프로필을 요청하지 않는다")
    void asksOnlyForTheAccount() {
        browser.login("kakao");
        new Browser(port).login("google");

        assertThat(PROVIDERS.authorizeRequests.get("kakao")).doesNotContainKey("scope");
        assertThat(PROVIDERS.authorizeRequests.get("google")).containsEntry("scope", "openid");
        assertThat(PROVIDERS.calls).doesNotContain("/google/me");
    }

    @Test
    @DisplayName("취소하면 로그인되지 않고 돌아온다")
    void cancelled() {
        PROVIDERS.cancel = true;

        assertThat(browser.login("kakao")).endsWith("/?login=failed");

        assertProblem(browser.get(MEMBERS_ONLY), 401, "UNAUTHENTICATED");
        assertThat(count("member")).isZero();
    }

    @Test
    @DisplayName("세션 쿠키는 스크립트가 읽을 수 없고, 로그인하면 새 값으로 바뀐다")
    void sessionCookie() {
        browser.get("/oauth2/authorization/kakao");
        String before = browser.sessionCookie();

        HttpResponse<String> response = loginAndGetLastResponse();

        assertThat(browser.sessionCookie()).isNotEqualTo(before);
        assertThat(sessionSetCookie(response)).contains("HttpOnly", "Secure", "SameSite=Lax", "Path=/",
                "Max-Age=" + LOGIN_DURATION.toSeconds());
    }

    @Test
    @DisplayName("쓸 때마다 세션과 쿠키의 기간이 다시 늘어난다")
    void renewed() {
        browser.login("kakao");
        long tenDays = Duration.ofDays(10).toMillis();
        jdbc.update("update spring_session set last_access_time = last_access_time - ?, expiry_time = expiry_time - ?",
                tenDays, tenDays);

        HttpResponse<String> response = browser.get(MEMBERS_ONLY);

        assertThat(sessionSetCookie(response)).contains("Max-Age=" + LOGIN_DURATION.toSeconds());
        assertThat(expiry()).isCloseTo(Instant.now().plus(LOGIN_DURATION), within(1, ChronoUnit.MINUTES));
    }

    @Test
    @DisplayName("기간이 지난 세션은 로그인한 것으로 보지 않는다")
    void expired() {
        browser.login("kakao");
        long past = LOGIN_DURATION.plusMinutes(1).toMillis();
        jdbc.update("update spring_session set last_access_time = last_access_time - ?, expiry_time = expiry_time - ?",
                past, past);

        assertProblem(browser.get(MEMBERS_ONLY), 401, "UNAUTHENTICATED");
    }

    @Test
    @DisplayName("로그인을 시작만 한 세션은 오래 두지 않는다")
    void abandoned() {
        browser.get("/oauth2/authorization/kakao");

        assertThat(expiry()).isBefore(Instant.now().plus(Duration.ofMinutes(11)));
    }

    @Test
    @DisplayName("서버를 다시 띄워도 로그인이 유지된다")
    void survivesRestart() {
        browser.login("google");

        try (ConfigurableApplicationContext restarted = new SpringApplicationBuilder(DailySubwayApplication.class).run(
                "--server.port=0",
                "--spring.datasource.url=" + postgres.getJdbcUrl(),
                "--spring.datasource.username=" + postgres.getUsername(),
                "--spring.datasource.password=" + postgres.getPassword())) {
            browser.connectTo(restarted.getEnvironment().getRequiredProperty("local.server.port", Integer.class));

            assertThat(browser.get(MEMBERS_ONLY).statusCode()).isEqualTo(404);
        }
    }

    @Test
    @DisplayName("CSRF 토큰이 없으면 거절하고, 있으면 로그아웃한다")
    void logout() {
        browser.login("kakao");
        browser.get(MEMBERS_ONLY);

        assertProblem(browser.post("/api/v1/auth/logout", false), 403, "CSRF_INVALID");
        assertThat(browser.get(MEMBERS_ONLY).statusCode()).isEqualTo(404);

        assertThat(browser.post("/api/v1/auth/logout", true).statusCode()).isEqualTo(204);
        assertThat(browser.sessionCookie()).isNull();
        assertThat(count("spring_session")).isZero();
        assertProblem(browser.get(MEMBERS_ONLY), 401, "UNAUTHENTICATED");
    }

    @Test
    @DisplayName("세션에는 회원 번호만 있고 계정 번호, 공급자의 토큰, 접속 주소가 없다")
    void sessionHoldsOnlyTheMember() {
        browser.login("google");

        Long member = jdbc.queryForObject("select id from member", Long.class);
        assertThat(jdbc.queryForObject("select principal_name from spring_session", String.class))
                .isEqualTo(String.valueOf(member));
        List<byte[]> attributes = jdbc.queryForList("select attribute_bytes from spring_session_attributes", byte[].class);
        assertThat(attributes).isNotEmpty().allSatisfy(bytes ->
                assertThat(new String(bytes, StandardCharsets.ISO_8859_1))
                        .doesNotContain("4012345678", "provider-token", "127.0.0.1", "0:0:0:0:0:0:0:1"));
    }

    @Test
    @DisplayName("로그에 계정 번호와 세션 ID 가 없다")
    void logs(CapturedOutput output) {
        browser.login("kakao");
        String cookie = browser.sessionCookie();
        browser.post("/api/v1/auth/logout", true);
        PROVIDERS.cancel = true;
        browser.login("google");

        assertThat(output.getAll())
                .doesNotContain("4012345678", cookie, new String(Base64.getDecoder().decode(cookie), StandardCharsets.UTF_8));
    }

    private HttpResponse<String> loginAndGetLastResponse() {
        browser.login("kakao");
        return browser.get(MEMBERS_ONLY);
    }

    private List<Map<String, Object>> accounts() {
        return jdbc.queryForList("select provider, provider_user_id from social_account");
    }

    private int count(String table) {
        return jdbc.queryForObject("select count(*) from " + table, Integer.class);
    }

    private Instant expiry() {
        return Instant.ofEpochMilli(jdbc.queryForObject("select expiry_time from spring_session", Long.class));
    }

    private static String sessionSetCookie(HttpResponse<String> response) {
        return response.headers().allValues("Set-Cookie").stream()
                .filter(header -> header.startsWith("SESSION="))
                .reduce((first, last) -> last)
                .orElseThrow(() -> new AssertionError("세션 쿠키를 보내지 않음"));
    }

    private static void assertProblem(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type")).hasValue("application/problem+json");
        assertThat(response.body()).contains("\"code\":\"" + code + "\"");
    }
}
