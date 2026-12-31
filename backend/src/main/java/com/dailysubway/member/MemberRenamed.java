package com.dailysubway.member;

import java.util.UUID;

/** 회원이 이름을 처음 정했거나 바꿨다. 커밋된 뒤에 처리한다. */
public record MemberRenamed(long memberId, UUID publicId, String name) {}
