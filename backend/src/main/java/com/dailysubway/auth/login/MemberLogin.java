package com.dailysubway.auth.login;

import com.dailysubway.member.SocialAccounts;
import com.dailysubway.member.SocialProvider;
import java.util.Locale;
import org.springframework.core.convert.converter.Converter;
import org.springframework.dao.DataAccessException;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.authentication.OAuth2LoginAuthenticationToken;
import org.springframework.stereotype.Component;

/** 공급자가 확인해 준 계정을 우리 회원으로 바꾼다. 세션에 저장되기 전에 불린다. */
@Component
class MemberLogin implements Converter<OAuth2LoginAuthenticationToken, OAuth2AuthenticationToken> {

    private final SocialAccounts accounts;

    MemberLogin(SocialAccounts accounts) {
        this.accounts = accounts;
    }

    @Override
    public OAuth2AuthenticationToken convert(OAuth2LoginAuthenticationToken login) {
        String registration = login.getClientRegistration().getRegistrationId();
        SocialProvider provider = SocialProvider.valueOf(registration.toUpperCase(Locale.ROOT));
        try {
            LoginMember member = new LoginMember(
                    accounts.findOrCreateMember(provider, login.getPrincipal().getName()));
            return new OAuth2AuthenticationToken(member, member.getAuthorities(), registration);
        } catch (DataAccessException e) {
            throw new AuthenticationServiceException("회원을 찾거나 만들지 못함", e);
        }
    }
}
