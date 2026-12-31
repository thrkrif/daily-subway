package com.dailysubway.auth.login;

import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.support.IntegrationTest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpResponse;
import java.net.http.WebSocket;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 로그인한 사람의 내 정보, 이름, 그 이름으로 타기. */
@IntegrationTest
class MemberRideTest {

    private static final FakeProviders PROVIDERS = new FakeProviders();
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    JdbcTemplate jdbc;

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
        jdbc.execute("truncate member, spring_session, report cascade");
        PROVIDERS.account = "1";
        browser = new Browser(port);
    }

    @Test
    @DisplayName("로그인하지 않았으면 member 가 null, 로그인하면 이름이 null, 이름을 정하면 그 이름이다")
    void me() {
        assertThat(browser.get("/api/v1/me").body()).isEqualTo("{\"member\":null}");
        assertThat(rename("졸린 너구리").body()).contains("UNAUTHENTICATED");

        browser.login("kakao");
        JsonNode member = JSON.readTree(browser.get("/api/v1/me").body()).get("member");
        assertThat(member.get("publicId").asString()).hasSize(36);
        assertThat(member.get("name").isNull()).isTrue();
        assertThat(member.get("chatSuspendedUntil").isNull()).isTrue();
        assertThat(member.properties()).hasSize(3);

        assertThat(rename("  졸린 너구리 ").statusCode()).isEqualTo(204);
        assertThat(browser.get("/api/v1/me").body()).contains("\"name\":\"졸린 너구리\"");
        assertThat(rename("열 글자를 넘는 긴 이름").body()).contains("VALIDATION_FAILED");
    }

    @Test
    @DisplayName("탄 채로 이름을 정하면 바로 알려지고, 다른 곳에서 타면 먼저 연결이 4001 로 끊긴다")
    void renameAndTakeOver() throws Exception {
        browser.login("kakao");
        browser.get("/api/v1/me");
        Ride first = ride();
        assertThat(first.me().get("publicId").isNull()).isTrue();

        rename("졸린 너구리");
        JsonNode renamed = first.next("renamed");
        assertThat(renamed.get("name").asString()).isEqualTo("졸린 너구리");
        assertThat(renamed.get("publicId").asString()).hasSize(36);

        Ride second = ride();
        assertThat(second.me().get("name").asString()).isEqualTo("졸린 너구리");
        assertThat(first.closed.get(5, TimeUnit.SECONDS)).isEqualTo(4001);
    }

    @Test
    @DisplayName("채팅을 보내면 저장되고 방의 모두가 받는다. 타지 않았으면 보낼 수 없다")
    void chat() throws Exception {
        browser.login("kakao");
        browser.get("/api/v1/me");
        String path = "/api/v1/rooms/line2/messages";
        assertThat(browser.post(path, "{\"content\":\"안녕\"}").body()).contains("NAME_REQUIRED");
        rename("졸린 너구리");
        assertThat(browser.post(path, "{\"content\":\"안녕\"}").body()).contains("NOT_IN_ROOM");
        Ride mine = ride();
        String passengerId = mine.next("welcome").get("passengerId").asString();
        Ride guest = ride(new Browser(port));
        guest.next("welcome");

        HttpResponse<String> sent = browser.post(path, "{\"content\":\" <b>안녕</b> \"}");

        assertThat(sent.statusCode()).isEqualTo(201);
        JsonNode line = JSON.readTree(sent.body());
        assertThat(line.get("content").asString()).isEqualTo("<b>안녕</b>");
        JsonNode heard = guest.next("chat");
        assertThat(heard.get("passengerId").asString()).isEqualTo(passengerId);
        for (String field : List.of("id", "publicId", "name", "content", "sentAt")) {
            assertThat(heard.get(field)).isEqualTo(line.get(field));
        }
        JsonNode read = JSON.readTree(new Browser(port).get(path).body());
        assertThat(read.at("/items/0")).isEqualTo(line);
        guest.socket.sendText("{\"type\":\"leave\"}", true);
    }

    @Test
    @DisplayName("로그아웃하면 그 세션의 연결만 4002 로 끊긴다")
    void logout() throws Exception {
        browser.login("kakao");
        browser.get("/api/v1/me");
        Ride mine = ride();
        mine.next("welcome");
        PROVIDERS.account = "2";
        Browser other = new Browser(port);
        other.login("kakao");
        Ride theirs = ride(other);
        theirs.next("welcome");

        browser.post("/api/v1/auth/logout", true);

        assertThat(mine.closed.get(5, TimeUnit.SECONDS)).isEqualTo(4002);
        theirs.next("left");
        assertThat(theirs.closed).isNotDone();
        theirs.socket.sendText("{\"type\":\"leave\"}", true);
    }

    @Test
    @DisplayName("탈퇴하면 모든 기기의 세션과 연결이 끊기고, 어느 테이블에도 그 회원이 남지 않는다")
    void leave() throws Exception {
        browser.login("kakao");
        browser.get("/api/v1/me");
        rename("졸린 너구리");
        long me = jdbc.queryForObject("select id from member", Long.class);
        Browser phone = new Browser(port);
        phone.login("kakao");
        Ride onPhone = ride(phone);
        onPhone.next("welcome");
        Ride guest = ride(new Browser(port));
        guest.next("welcome");
        browser.post("/api/v1/rooms/line2/messages", "{\"content\":\"안녕\"}");
        long other = jdbc.queryForObject(
                "insert into member (public_id, name, created_at) values (gen_random_uuid(), '토끼', now()) returning id", Long.class);
        jdbc.update("insert into block values (?, ?, now()), (?, ?, now())", me, other, other, me);
        jdbc.update("""
                insert into report (message_id, message_content, message_sent_at, reported_member_id, reporter_member_id, created_at)
                values (1, '신고된 말', now(), ?, ?, now()), (2, '신고한 말', now(), ?, ?, now())""", me, other, other, me);

        assertThat(browser.delete("/api/v1/me").statusCode()).isEqualTo(204);

        assertThat(browser.sessionCookie()).isNull();
        assertThat(onPhone.closed.get(5, TimeUnit.SECONDS)).isEqualTo(4002);
        guest.next("left");
        assertThat(guest.closed).isNotDone();
        assertThat(phone.get("/api/v1/me").body()).isEqualTo("{\"member\":null}");
        assertThat(count("spring_session where principal_name is not null")).isZero();
        assertThat(jdbc.queryForList("select id from member", Long.class)).containsExactly(other);
        assertThat(count("social_account")).isZero();
        assertThat(count("chat_message")).isZero();
        assertThat(count("block")).isZero();
        assertThat(count("report where reported_member_id = " + me + " or reporter_member_id = " + me)).isZero();
        assertThat(count("report")).isEqualTo(2);

        browser.login("kakao");
        assertThat(browser.get("/api/v1/me").body()).contains("\"name\":null");
        guest.socket.sendText("{\"type\":\"leave\"}", true);
    }

    @Test
    @DisplayName("로그인하지 않으면 탈퇴할 수 없다")
    void leaveAsGuest() {
        browser.get("/api/v1/me");
        assertThat(browser.delete("/api/v1/me").body()).contains("UNAUTHENTICATED");
    }

    private int count(String rows) {
        return jdbc.queryForObject("select count(*) from " + rows, Integer.class);
    }

    private HttpResponse<String> rename(String name) {
        return browser.put("/api/v1/me/name", JSON.writeValueAsString(new Name(name)));
    }

    private record Name(String name) {}

    private Ride ride() throws Exception {
        return ride(browser);
    }

    private Ride ride(Browser who) throws Exception {
        Ride ride = new Ride();
        WebSocket.Builder builder = HttpClient.newHttpClient().newWebSocketBuilder();
        if (who.sessionCookie() != null) {
            builder.header("Cookie", "SESSION=" + who.sessionCookie());
        }
        ride.socket = builder
                .buildAsync(URI.create("ws://localhost:" + port + "/ws"), ride)
                .get(5, TimeUnit.SECONDS);
        ride.socket.sendText("{\"type\":\"join\",\"room\":\"line2\"}", true);
        return ride;
    }

    private static class Ride implements WebSocket.Listener {

        final CompletableFuture<Integer> closed = new CompletableFuture<>();
        private final BlockingQueue<JsonNode> inbox = new LinkedBlockingQueue<>();
        private final StringBuilder part = new StringBuilder();
        WebSocket socket;

        @Override
        public CompletionStage<?> onText(WebSocket socket, CharSequence data, boolean last) {
            part.append(data);
            if (last) {
                inbox.add(JSON.readTree(part.toString()));
                part.setLength(0);
            }
            socket.request(1);
            return null;
        }

        @Override
        public CompletionStage<?> onClose(WebSocket socket, int status, String reason) {
            closed.complete(status);
            return null;
        }

        /** 방에 탄 나. 다른 테스트의 승객이 남아 있을 수 있다 */
        JsonNode me() throws Exception {
            JsonNode welcome = next("welcome");
            return welcome.get("passengers").valueStream()
                    .filter(passenger -> passenger.get("passengerId").equals(welcome.get("passengerId")))
                    .findFirst()
                    .orElseThrow();
        }

        JsonNode next(String type) throws Exception {
            while (true) {
                JsonNode message = inbox.poll(5, TimeUnit.SECONDS);
                assertThat(message).as(type + " 메시지").isNotNull();
                if (message.get("type").asString().equals(type)) {
                    return message;
                }
            }
        }
    }
}
