package com.dailysubway.auth.login;

import com.dailysubway.member.MemberLeft;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/** 탈퇴한 회원의 세션을 모든 기기에서 지운다. 세션은 회원 번호로 찾는다({@link LoginMember#getName()}). */
@Component
class MemberSessions {

    private final FindByIndexNameSessionRepository<?> sessions;

    MemberSessions(FindByIndexNameSessionRepository<?> sessions) {
        this.sessions = sessions;
    }

    @TransactionalEventListener
    void on(MemberLeft event) {
        sessions.findByPrincipalName(String.valueOf(event.memberId())).keySet().forEach(sessions::deleteById);
    }
}
