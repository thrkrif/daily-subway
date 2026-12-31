package com.dailysubway.room.live;

import java.time.Duration;
import java.time.Instant;

/** 1초에 받을 수를 정해 둔다. 연결 하나의 메시지는 차례로 오므로 잠그지 않는다. */
final class RateLimit {

    private final int perSecond;
    private double left;
    private Instant last;

    RateLimit(int perSecond, Instant now) {
        this.perSecond = perSecond;
        this.left = perSecond;
        this.last = now;
    }

    boolean tryAcquire(Instant now) {
        left = Math.min(perSecond, left + Duration.between(last, now).toNanos() / 1e9 * perSecond);
        last = now;
        if (left < 1) {
            return false;
        }
        left--;
        return true;
    }
}
