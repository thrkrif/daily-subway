package com.dailysubway.moderation;

import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.support.IntegrationTest;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;

/** 관리자용 안내에 적힌 SQL 을 그대로 실행해 본다. psql 변수와 JdbcClient 의 이름 붙인 값은 쓰는 법이 같다. */
@IntegrationTest
class AdminSqlTest {

    private static final Path GUIDE = Path.of("../docs/guides/moderation.md");

    /** 제목마다 그 아래의 SQL */
    private static Map<String, String> sql;

    @Autowired
    JdbcClient jdbc;

    @BeforeAll
    static void readGuide() throws IOException {
        sql = Pattern.compile("^### (.+?)\\n.*?^```sql\\n(.+?);\\n```", Pattern.MULTILINE | Pattern.DOTALL)
                .matcher(Files.readString(GUIDE))
                .results()
                .collect(Collectors.toMap((MatchResult found) -> found.group(1), found -> found.group(2)));
        assertThat(sql).containsOnlyKeys("신고 보기", "메시지 지우기", "채팅 정지", "채팅 정지 해제", "처리한 것으로 표시");
    }

    /** 회원 1·2 가 회원 3 의 채팅 10 을, 회원 1 이 회원 2 의 채팅 11 을 신고했다 */
    @BeforeEach
    void reset() {
        jdbc.sql("truncate member, report restart identity cascade").update();
        jdbc.sql("""
                insert into member (public_id, name, created_at)
                select gen_random_uuid(), '회원 ' || n, now() from generate_series(1, 3) n""").update();
        jdbc.sql("""
                insert into chat_message (id, room, member_id, sender_name, content, sent_at) values
                (10, 'line2', 3, '회원 3', '나쁜 말', now()), (11, 'line2', 2, '회원 2', '괜찮은 말', now())""").update();
        jdbc.sql("""
                insert into report (message_id, message_content, message_sent_at,
                                    reported_member_id, reporter_member_id, created_at) values
                (10, '나쁜 말', now(), 3, 1, now()),
                (10, '나쁜 말', now(), 3, 2, now()),
                (11, '괜찮은 말', now(), 2, 1, now())""").update();
    }

    @Test
    @DisplayName("신고를 보고, 메시지를 지우고, 채팅을 정지하고, 처리한 것으로 표시한다")
    void handle() {
        List<Map<String, Object>> reports = run("신고 보기").query().listOfRows();
        assertThat(reports).hasSize(3);
        assertThat(reports.getFirst())
                .containsEntry("message_content", "나쁜 말")
                .containsEntry("member_id", 3L)
                .containsEntry("name", "회원 3")
                .containsEntry("reported_times", 2L);

        assertThat(run("메시지 지우기").param("report_id", 1).update()).isEqualTo(1);
        assertThat(jdbc.sql("select id from chat_message").query(Long.class).list()).containsExactly(11L);

        assertThat(run("채팅 정지").param("report_id", 1).param("days", 7).update()).isEqualTo(1);
        assertThat(suspended()).containsExactly(3L);

        assertThat(run("처리한 것으로 표시").param("report_id", 1).update()).isEqualTo(2);
        assertThat(run("신고 보기").query().listOfRows()).singleElement()
                .satisfies(row -> assertThat(row).containsEntry("message_content", "괜찮은 말"));

        assertThat(run("채팅 정지 해제").param("member_id", 3).update()).isEqualTo(1);
        assertThat(suspended()).isEmpty();
    }

    @Test
    @DisplayName("탈퇴한 회원의 신고도 볼 수 있고, 정지할 회원이 없으면 아무도 정지되지 않는다")
    void leftMember() {
        jdbc.sql("delete from member where id = 3").update();

        assertThat(run("신고 보기").query().listOfRows()).hasSize(3);
        assertThat(run("채팅 정지").param("report_id", 1).param("days", 7).update()).isZero();
    }

    private StatementSpec run(String title) {
        return jdbc.sql(sql.get(title));
    }

    /** 앞으로 6일 넘게 정지된 회원 */
    private List<Long> suspended() {
        return jdbc.sql("select id from member where chat_suspended_until > now() + interval '6 days'")
                .query(Long.class)
                .list();
    }
}
