package com.dailysubway.chat.message;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param maxLength 채팅 한 건의 최대 글자 수(PRD P-03)
 * @param limitCount {@code limitWindow} 동안 보낼 수 있는 수(PRD P-07)
 * @param dayStartsAt 하루가 시작되는 서울 시각(PRD P-04)
 */
@ConfigurationProperties("subway.chat")
record ChatPolicy(int maxLength, int limitCount, Duration limitWindow, LocalTime dayStartsAt) {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    /** 오늘 하루가 시작된 때. 새벽 4시 전이면 어제 4시다. */
    Instant startOfToday(Instant now) {
        ZonedDateTime seoul = now.atZone(SEOUL);
        ZonedDateTime start = seoul.with(dayStartsAt);
        return (seoul.isBefore(start) ? start.minusDays(1) : start).toInstant();
    }
}
