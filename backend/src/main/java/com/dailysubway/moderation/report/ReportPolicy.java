package com.dailysubway.moderation.report;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param reportRetention 신고된 때부터 신고 기록을 두는 기간(PRD P-08) */
@ConfigurationProperties("subway.moderation")
record ReportPolicy(Duration reportRetention) {}
