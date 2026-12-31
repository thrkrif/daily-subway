package com.dailysubway.room.live;

import java.util.Base64;
import java.util.random.RandomGenerator;

/** 승객에게 붙이는 임의의 값. */
final class Identities {

    private final RandomGenerator random;

    /** @param random 운영에서는 짐작할 수 없는 값을 만드는 {@code SecureRandom} 이어야 한다 */
    Identities(RandomGenerator random) {
        this.random = random;
    }

    String passengerId() {
        return text(6);
    }

    String resumeKey() {
        return text(16);
    }

    /** 비회원 이름(PRD P-09) */
    String guestName() {
        return "승객 " + random.nextInt(1000, 10_000);
    }

    private String text(int bytes) {
        byte[] value = new byte[bytes];
        random.nextBytes(value);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
    }
}
