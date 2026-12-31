package com.dailysubway.chat.message;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;

/** 회원마다 정해진 시간 동안 보낼 수 있는 수를 센다(PRD P-07). 서버를 다시 띄우면 처음부터 센다. */
@Component
class SendingLimit {

    private final ChatPolicy policy;
    private final Map<Long, Deque<Instant>> sent = new HashMap<>();

    SendingLimit(ChatPolicy policy) {
        this.policy = policy;
    }

    /** @return 지금 보내도 되면 비어 있고, 아니면 기다려야 하는 시간 */
    synchronized Optional<Duration> tryAcquire(long memberId, Instant now) {
        Instant from = now.minus(policy.limitWindow());
        // 보낸 지 오래된 회원까지 여기서 함께 비운다
        sent.values().removeIf(times -> {
            times.removeIf(time -> !time.isAfter(from));
            return times.isEmpty();
        });
        Deque<Instant> times = sent.computeIfAbsent(memberId, id -> new ArrayDeque<>());
        if (times.size() >= policy.limitCount()) {
            return Optional.of(Duration.between(from, times.getFirst()));
        }
        times.addLast(now);
        return Optional.empty();
    }
}
