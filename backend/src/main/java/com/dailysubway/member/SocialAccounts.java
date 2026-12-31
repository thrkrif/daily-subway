package com.dailysubway.member;

/** 소셜 계정으로 회원을 알아본다(ADR-0003). */
public interface SocialAccounts {

    /**
     * 이 계정의 회원 번호. 처음 보는 계정이면 이름이 없는 회원을 만든다.
     *
     * @throws org.springframework.dao.DataIntegrityViolationException 같은 계정의 첫 로그인이 동시에 온 경우
     */
    long findOrCreateMember(SocialProvider provider, String providerUserId);
}
