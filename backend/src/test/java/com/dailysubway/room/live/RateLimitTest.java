package com.dailysubway.room.live;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class RateLimitTest {

    private final Instant start = Instant.parse("2027-01-01T00:00:00Z");
    private final RateLimit limit = new RateLimit(20, start);

    private long accepted(int count, Instant at) {
        return IntStream.range(0, count).filter(i -> limit.tryAcquire(at)).count();
    }

    @Test
    @DisplayName("1초에 정한 수만 받고 나머지는 버린다")
    void limits() {
        assertThat(accepted(100, start)).isEqualTo(20);
        assertThat(accepted(100, start.plusMillis(500))).isEqualTo(10);
        assertThat(accepted(100, start.plusSeconds(60))).isEqualTo(20);
    }
}
