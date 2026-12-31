package com.dailysubway.chat;

import java.time.Instant;
import java.util.Optional;

/** 다른 모듈이 채팅을 찾는 길. */
public interface ChatMessages {

    /** 오늘 채팅만 찾는다. 하루가 지난 것은 아직 지우지 않았어도 없는 것이다. */
    Optional<SentMessage> find(long messageId);

    /** @param memberId 보낸 회원 */
    record SentMessage(long id, long memberId, String content, Instant sentAt) {}
}
