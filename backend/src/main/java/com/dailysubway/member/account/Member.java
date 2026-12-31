package com.dailysubway.member.account;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;

@Entity
class Member {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private UUID publicId;

    /** 이름을 정하기 전에는 {@code null}. */
    private String name;

    private Instant chatSuspendedUntil;

    private Instant createdAt;

    protected Member() {}

    Member(UUID publicId, Instant createdAt) {
        this.publicId = publicId;
        this.createdAt = createdAt;
    }

    Long id() {
        return id;
    }
}
