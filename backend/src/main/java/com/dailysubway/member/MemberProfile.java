package com.dailysubway.member;

import java.time.Instant;
import java.util.UUID;

/**
 * 회원 한 명.
 *
 * @param id 서버 안에서만 쓴다. 화면에 보내지 않는다
 * @param publicId 다른 승객에게 보여도 되는 ID
 * @param name 이름을 정하기 전이면 {@code null}
 * @param chatSuspendedUntil 채팅이 정지되어 있으면 풀리는 시각, 아니면 {@code null}
 */
public record MemberProfile(long id, UUID publicId, String name, Instant chatSuspendedUntil) {}
