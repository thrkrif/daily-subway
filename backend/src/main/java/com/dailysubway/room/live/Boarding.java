package com.dailysubway.room.live;

import com.dailysubway.member.MemberProfile;

/**
 * 타려는 사람.
 *
 * @param memberId 로그인하지 않았으면 {@code null}
 * @param publicId 이름을 정하지 않았으면 {@code null}. 그동안은 비회원과 같다
 * @param name 이름을 정하지 않았으면 {@code null}
 */
record Boarding(Long memberId, String publicId, String name) {

    static final Boarding GUEST = new Boarding(null, null, null);

    static Boarding of(MemberProfile member) {
        return member.name() == null
                ? new Boarding(member.id(), null, null)
                : new Boarding(member.id(), member.publicId().toString(), member.name());
    }
}
