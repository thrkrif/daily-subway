package com.dailysubway.chat.message;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ChatPolicyTest {

    @ParameterizedTest
    @CsvSource({
        "2026-12-31T04:00:00+09:00, 2026-12-31T04:00:00+09:00",
        "2026-12-31T03:59:59+09:00, 2026-12-30T04:00:00+09:00",
        "2026-12-31T23:30:00+09:00, 2026-12-31T04:00:00+09:00",
        "2027-01-01T00:30:00+09:00, 2026-12-31T04:00:00+09:00",
    })
    @DisplayName("하루는 서울 시각 새벽 4시에 바뀐다")
    void startOfToday(String now, String start) {
        ChatPolicy policy = new ChatPolicy(60, 5, Duration.ofSeconds(10), LocalTime.of(4, 0));

        assertThat(policy.startOfToday(Instant.parse(now))).isEqualTo(Instant.parse(start));
    }
}
