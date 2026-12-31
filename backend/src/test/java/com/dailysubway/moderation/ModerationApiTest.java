package com.dailysubway.moderation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import com.dailysubway.support.IntegrationTest;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class ModerationApiTest {

    private static final UUID RACCOON = UUID.randomUUID();
    private static final UUID RABBIT = UUID.randomUUID();
    private static final String BLOCKS = "/api/v1/me/blocks";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    /** 회원 1 너구리, 회원 2 토끼(채팅 1 을 보냄), 회원 3 은 이름을 정하지 않음 */
    @BeforeEach
    void reset() {
        jdbc.execute("truncate member, report restart identity cascade");
        jdbc.update("insert into member (public_id, name, created_at) values (?, '너구리', now()), (?, '토끼', now()), (?, null, now())",
                RACCOON, RABBIT, UUID.randomUUID());
        jdbc.update("insert into chat_message (room, member_id, sender_name, content, sent_at) values ('line2', 2, '토끼', '나쁜 말', now())");
    }

    @Test
    @DisplayName("신고하면 내용이 복사되어 채팅을 지워도 남는다")
    void report() {
        assertThat(report(1, 1)).hasStatus(204);
        jdbc.update("delete from chat_message");

        Map<String, Object> saved = jdbc.queryForMap("select * from report");
        assertThat(saved)
                .containsEntry("message_id", 1L)
                .containsEntry("message_content", "나쁜 말")
                .containsEntry("reported_member_id", 2L)
                .containsEntry("reporter_member_id", 1L)
                .containsEntry("handled_at", null);
    }

    @Test
    @DisplayName("두 번 신고, 자기 신고, 없는 채팅, 하루가 지난 채팅을 거절한다")
    void wrongReport() {
        report(1, 1);
        assertCode(report(1, 1), 409, "ALREADY_REPORTED");
        assertCode(report(2, 1), 409, "SELF_NOT_ALLOWED");
        assertCode(report(1, 99), 404, "NOT_FOUND");
        jdbc.update("insert into chat_message (room, member_id, sender_name, content, sent_at) values ('line2', 2, '토끼', '어제', now() - interval '1 day')");
        assertCode(report(1, 2), 404, "NOT_FOUND");
        assertCode(send(1, HttpMethod.POST, "/api/v1/reports", "{}"), 400, "VALIDATION_FAILED");
        assertThat(jdbc.queryForObject("select count(*) from report", Integer.class)).isEqualTo(1);
    }

    @Test
    @DisplayName("차단하고, 목록을 보고, 푼다. 되풀이해도 같은 결과다")
    void block() {
        assertThat(send(1, HttpMethod.PUT, BLOCKS + "/" + RABBIT, null)).hasStatus(204);
        assertThat(send(1, HttpMethod.PUT, BLOCKS + "/" + RABBIT, null)).hasStatus(204);
        assertThat(send(1, HttpMethod.GET, BLOCKS, null)).bodyJson()
                .isStrictlyEqualTo("{\"items\": [{\"publicId\": \"%s\", \"name\": \"토끼\"}]}".formatted(RABBIT));
        assertThat(send(2, HttpMethod.GET, BLOCKS, null)).bodyJson().isStrictlyEqualTo("{\"items\": []}");

        assertThat(send(1, HttpMethod.DELETE, BLOCKS + "/" + RABBIT, null)).hasStatus(204);
        assertThat(send(1, HttpMethod.DELETE, BLOCKS + "/" + UUID.randomUUID(), null)).hasStatus(204);
        assertThat(send(1, HttpMethod.GET, BLOCKS, null)).bodyJson().isStrictlyEqualTo("{\"items\": []}");
    }

    @Test
    @DisplayName("자신이나 없는 사람은 차단할 수 없다")
    void wrongBlock() {
        assertCode(send(1, HttpMethod.PUT, BLOCKS + "/" + RACCOON, null), 409, "SELF_NOT_ALLOWED");
        assertCode(send(1, HttpMethod.PUT, BLOCKS + "/" + UUID.randomUUID(), null), 404, "NOT_FOUND");
        assertCode(send(1, HttpMethod.PUT, BLOCKS + "/x", null), 400, "VALIDATION_FAILED");
    }

    @Test
    @DisplayName("이름을 정하지 않았거나 로그인하지 않으면 할 수 없다")
    void membersOnly() {
        assertCode(report(3, 1), 403, "NAME_REQUIRED");
        assertCode(send(3, HttpMethod.GET, BLOCKS, null), 403, "NAME_REQUIRED");
        assertCode(send(3, HttpMethod.PUT, BLOCKS + "/" + RABBIT, null), 403, "NAME_REQUIRED");
        assertCode(mvc.get().uri(BLOCKS).exchange(), 401, "UNAUTHENTICATED");
    }

    private MvcTestResult report(long memberId, long messageId) {
        return send(memberId, HttpMethod.POST, "/api/v1/reports", "{\"messageId\": %d}".formatted(messageId));
    }

    private MvcTestResult send(long memberId, HttpMethod method, String path, String body) {
        var request = mvc.method(method).uri(path).with(user(String.valueOf(memberId))).with(csrf());
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return request.exchange();
    }

    private static void assertCode(MvcTestResult result, int status, String code) {
        assertThat(result).hasStatus(status).bodyJson().extractingPath("$.code").isEqualTo(code);
    }
}
