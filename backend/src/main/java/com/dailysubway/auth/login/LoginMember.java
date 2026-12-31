package com.dailysubway.auth.login;

import java.io.Serializable;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.user.OAuth2User;

/**
 * 세션에 남기는 로그인한 사람. 회원 번호만 담고, 공급자가 준 번호와 토큰은 담지 않는다(DATA-MODEL 2.6).
 *
 * <p>{@link #getName()} 이 회원 번호라서 세션 테이블의 {@code principal_name} 도 회원 번호가 된다.
 */
record LoginMember(long memberId) implements OAuth2User, Serializable {

    @Override
    public Map<String, Object> getAttributes() {
        return Map.of();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of();
    }

    @Override
    public String getName() {
        return String.valueOf(memberId);
    }
}
