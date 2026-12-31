package com.dailysubway.member.account;

import com.dailysubway.member.MemberProfile;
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

    UUID publicId() {
        return publicId;
    }

    void rename(String name) {
        this.name = name;
    }

    /** 이미 풀린 채팅 정지는 없는 것으로 본다. */
    MemberProfile profileAt(Instant now) {
        boolean suspended = chatSuspendedUntil != null && now.isBefore(chatSuspendedUntil);
        return new MemberProfile(id, publicId, name, suspended ? chatSuspendedUntil : null);
    }
}
