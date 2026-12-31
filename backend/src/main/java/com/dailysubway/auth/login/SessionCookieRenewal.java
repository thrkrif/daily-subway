package com.dailysubway.auth.login;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.CookieSerializer.CookieValue;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 로그인한 사람이 요청할 때마다 세션 쿠키를 다시 보내 기간을 늘린다(PRD P-13).
 *
 * <p>Spring Session 은 서버 쪽 세션만 늘리고 쿠키는 처음 만들 때만 보낸다. 그대로 두면 매일 써도 로그인한 지 30일에 풀린다.
 */
class SessionCookieRenewal extends OncePerRequestFilter {

    private final CookieSerializer cookies;

    SessionCookieRenewal(CookieSerializer cookies) {
        this.cookies = cookies;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        HttpSession session = request.getSession(false);
        if (session != null && authentication != null && authentication.getPrincipal() instanceof LoginMember) {
            cookies.writeCookieValue(new CookieValue(request, response, session.getId()));
        }
        chain.doFilter(request, response);
    }
}
