package com.dailysubway.chat.message;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SendingLimitTest {

    private static final Instant NOW = Instant.parse("2026-12-31T00:10:00Z");

    private final SendingLimit limit =
            new SendingLimit(new ChatPolicy(60, 5, Duration.ofSeconds(10), LocalTime.of(4, 0)));

    @Test
    @DisplayName("10초에 5개까지이고, 가장 먼저 보낸 것이 10초를 넘기면 다시 보낼 수 있다")
    void window() {
        for (int i = 0; i < 5; i++) {
            assertThat(limit.tryAcquire(1, NOW.plusSeconds(i))).isEmpty();
        }

        assertThat(limit.tryAcquire(1, NOW.plusSeconds(7))).contains(Duration.ofSeconds(3));
        assertThat(limit.tryAcquire(2, NOW.plusSeconds(7))).isEmpty();
        assertThat(limit.tryAcquire(1, NOW.plusSeconds(10))).isEmpty();
        assertThat(limit.tryAcquire(1, NOW.plusSeconds(10))).contains(Duration.ofSeconds(1));
    }
}
