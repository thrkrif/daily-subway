package com.dailysubway.member;

import java.security.Principal;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** 다른 모듈이 회원을 찾는 길. */
public interface Members {

    Optional<MemberProfile> find(long memberId);

    /**
     * 이름까지 정한 회원(API 1장의 권한 `회원`).
     *
     * @throws com.dailysubway.common.error.ApiException 탈퇴했으면 {@code UNAUTHENTICATED}, 이름이 없으면 {@code NAME_REQUIRED}
     */
    MemberProfile require(long memberId);

    /** 다른 승객에게 보여도 되는 ID. 탈퇴한 회원은 빠진다 */
    Map<Long, UUID> publicIds(Collection<Long> memberIds);

    /** 로그인한 사람의 회원 번호. 로그인하지 않았으면 {@code null} */
    static Long idOf(Principal principal) {
        return principal == null ? null : Long.valueOf(principal.getName());
    }
}
