package com.dailysubway.chat.message;

import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.support.IntegrationTest;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** 읽기와 권한. 보내기는 타고 있어야 하므로 {@code MemberRideTest} 가 실제 연결로 본다. */
@IntegrationTest
class ChatApiTest {

    private static final UUID SENDER = UUID.randomUUID();

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ChatPolicy policy;

    @Autowired
    Clock clock;

    Instant today;

    @BeforeEach
    void reset() {
        jdbc.execute("truncate member restart identity cascade");
        jdbc.update("insert into member (public_id, name, created_at) values (?, '깬 너구리', now())", SENDER);
        today = policy.startOfToday(clock.instant());
    }

    @Test
    @DisplayName("로그인하지 않아도 오늘 채팅만 최근 것부터 읽고, 나눠 읽는다")
    void read() {
        save("어제", today.minusMillis(1));
        save("하나", today);
        save("둘", today.plusMillis(1));
        save("셋", today.plusMillis(2));

        assertThat(get("?size=2")).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"items": [{"id": 4, "publicId": "%s", "name": "졸린 너구리", "content": "셋"}, {"id": 3, "content": "둘"}],
                 "nextBefore": 3}""".formatted(SENDER));
        assertThat(get("?size=2&before=3")).bodyJson().isLenientlyEqualTo("""
                {"items": [{"id": 2, "content": "하나"}], "nextBefore": null}""");
    }

    @Test
    @DisplayName("없는 방과 잘못된 쪽 크기를 거절한다")
    void wrong() {
        assertThat(mvc.get().uri("/api/v1/rooms/line1/messages")).hasStatus(404);
        assertThat(get("?size=101")).hasStatus(400);
        assertThat(get("?size=0")).hasStatus(400);
        assertThat(get("?before=x")).hasStatus(400);
    }

    @Test
    @DisplayName("로그인하지 않으면 보낼 수 없다")
    void guest() {
        assertThat(mvc.post().uri("/api/v1/rooms/line2/messages")
                        .cookie(new jakarta.servlet.http.Cookie("XSRF-TOKEN", "t"))
                        .header("X-XSRF-TOKEN", "t")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"안녕\"}"))
                .hasStatus(401);
    }

    private MvcTestResult get(String query) {
        return mvc.get().uri("/api/v1/rooms/line2/messages" + query).exchange();
    }

    private void save(String content, Instant sentAt) {
        jdbc.update(
                "insert into chat_message (room, member_id, sender_name, content, sent_at) values ('line2', 1, '졸린 너구리', ?, ?)",
                content, Timestamp.from(sentAt));
    }
}
