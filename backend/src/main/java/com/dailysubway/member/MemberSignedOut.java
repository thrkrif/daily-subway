package com.dailysubway.member;

/**
 * 로그아웃했다.
 *
 * @param sessionId 끝난 세션. 다른 기기의 로그인은 그대로다
 */
public record MemberSignedOut(String sessionId) {}
