package com.dailysubway.moderation.report;

import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.support.IntegrationTest;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

@IntegrationTest
class OldReportCleanerTest {

    @Autowired
    JdbcClient jdbc;

    @Autowired
    ReportPolicy policy;

    @Test
    @DisplayName("신고된 지 30일이 되면 처리했는지와 관계없이 지운다")
    void clear() {
        jdbc.sql("truncate report").update();
        jdbc.sql("""
                insert into report (message_id, message_content, message_sent_at, created_at) values
                (1, '30일', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'),
                (2, '30일 직전', '2026-12-01T00:00:00Z', '2026-12-01T00:00:01Z')""").update();
        Clock clock = Clock.fixed(Instant.parse("2026-12-31T00:00:00Z"), ZoneOffset.UTC);

        new OldReportCleaner(jdbc, policy, clock).clear();

        assertThat(jdbc.sql("select message_id from report").query(Long.class).list()).containsExactly(2L);
    }
}
