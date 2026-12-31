package com.dailysubway.member;

/** 회원이 탈퇴했다. 회원과 연결된 행은 이미 지워졌다. 커밋된 뒤에 처리한다. */
public record MemberLeft(long memberId) {}
