package com.dailysubway.auth.login;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param loginDuration 마지막으로 쓴 때부터 로그인이 유지되는 기간(PRD P-13) */
@ConfigurationProperties("subway.auth")
record AuthProperties(Duration loginDuration) {}
