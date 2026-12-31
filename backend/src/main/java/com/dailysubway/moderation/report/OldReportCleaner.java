package com.dailysubway.moderation.report;

import java.sql.Timestamp;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 보존 기간이 지난 신고를 처리했는지와 관계없이 지운다. */
@Component
class OldReportCleaner {

    private static final Logger log = LoggerFactory.getLogger(OldReportCleaner.class);

    private final JdbcClient jdbc;
    private final ReportPolicy policy;
    private final Clock clock;

    OldReportCleaner(JdbcClient jdbc, ReportPolicy policy, Clock clock) {
        this.jdbc = jdbc;
        this.policy = policy;
        this.clock = clock;
    }

    @Scheduled(cron = "0 0 * * * *")
    void clear() {
        int deleted = jdbc.sql("DELETE FROM report WHERE created_at <= :limit")
                .param("limit", Timestamp.from(clock.instant().minus(policy.reportRetention())))
                .update();
        if (deleted > 0) {
            log.info("보존 기간이 지난 신고 {}건을 지움", deleted);
        }
    }
}
