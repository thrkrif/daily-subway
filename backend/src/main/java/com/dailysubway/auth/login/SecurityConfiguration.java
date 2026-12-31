package com.dailysubway.auth.login;

import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;
import com.dailysubway.member.MemberSignedOut;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.ObjectPostProcessor;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.web.OAuth2LoginAuthenticationFilter;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.web.servlet.HandlerExceptionResolver;

/** 로그인, 로그아웃, CSRF, 주소별 권한(ADR-0003, API 1·2장). */
@Configuration(proxyBeanMethods = false)
class SecurityConfiguration {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfiguration.class);

    private final AuthProperties properties;
    private final HandlerExceptionResolver errors;
    private final ApplicationEventPublisher events;

    SecurityConfiguration(
            AuthProperties properties,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors,
            ApplicationEventPublisher events) {
        this.properties = properties;
        this.errors = errors;
        this.events = events;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, MemberLogin memberLogin, CookieSerializer cookies)
            throws Exception {
        return http
                .authorizeHttpRequests(requests -> requests
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/ws", "/actuator/health").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/me", "/api/v1/rooms/*/messages").permitAll()
                        .anyRequest().authenticated())
                .oauth2Login(login -> login
                        .authorizedClientRepository(new DiscardedTokens())
                        .userInfoEndpoint(userInfo -> userInfo.oidcUserService(accountOnly()))
                        // 기본값은 접속 주소(IP)를 세션에 함께 저장한다
                        .authenticationDetailsSource(request -> null)
                        .successHandler(this::loggedIn)
                        .failureHandler(this::loginFailed)
                        .withObjectPostProcessor(new ObjectPostProcessor<OAuth2LoginAuthenticationFilter>() {
                            @Override
                            public <T extends OAuth2LoginAuthenticationFilter> T postProcess(T filter) {
                                filter.setAuthenticationResultConverter(memberLogin);
                                return filter;
                            }
                        }))
                .logout(logout -> logout
                        .logoutUrl("/api/v1/auth/logout")
                        .addLogoutHandler((request, response, authentication) -> signedOut(request))
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .csrf(csrf -> csrf.spa())
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, ex) ->
                                respond(request, response, ErrorCode.UNAUTHENTICATED))
                        // 지금 거절하는 까닭은 CSRF 하나뿐이다
                        .accessDeniedHandler((request, response, ex) ->
                                respond(request, response, ErrorCode.CSRF_INVALID)))
                .requestCache(RequestCacheConfigurer::disable)
                .addFilterBefore(new SessionCookieRenewal(cookies), AuthorizationFilter.class)
                .build();
    }

    /** 구글의 계정 번호는 ID 토큰에 있다. 프로필을 주는 주소는 부르지 않는다. */
    private static OidcUserService accountOnly() {
        OidcUserService service = new OidcUserService();
        service.setRetrieveUserInfo(request -> false);
        return service;
    }

    /** 로그인하기 전의 세션은 짧고({@code spring.session.timeout}), 로그인하면 길어진다. */
    private void loggedIn(HttpServletRequest request, HttpServletResponse response, Authentication authentication)
            throws IOException {
        request.getSession().setMaxInactiveInterval(Math.toIntExact(properties.loginDuration().toSeconds()));
        response.sendRedirect("/?login=done");
    }

    private void loginFailed(HttpServletRequest request, HttpServletResponse response, AuthenticationException ex)
            throws IOException {
        if (ex instanceof OAuth2AuthenticationException oauth) {
            // 오류 코드는 주소에 실려 오므로 로그를 흐트러뜨릴 글자를 뺀다
            log.info("소셜 로그인 실패: {}", oauth.getError().getErrorCode().replaceAll("[^\\w.-]", "_"));
        } else {
            log.error("소셜 로그인 실패", ex);
        }
        response.sendRedirect("/?login=failed");
    }

    private void signedOut(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            events.publishEvent(new MemberSignedOut(session.getId()));
        }
    }

    private void respond(HttpServletRequest request, HttpServletResponse response, ErrorCode code) {
        errors.resolveException(request, response, null, new ApiException(code));
    }
}
