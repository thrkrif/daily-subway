package com.dailysubway.chat.message;

import com.dailysubway.room.Rooms;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 지난 하루의 채팅을 지운다(FR-0303).
 *
 * <p>매시 정각에 본다. 하루가 바뀌는 시각(PRD P-04)에 서버가 꺼져 있었더라도 다음 정각에 지워진다.
 */
@Component
class PastChatCleaner {

    private static final Logger log = LoggerFactory.getLogger(PastChatCleaner.class);

    private final ChatMessageRepository messages;
    private final Rooms rooms;
    private final ChatPolicy policy;
    private final Clock clock;

    PastChatCleaner(ChatMessageRepository messages, Rooms rooms, ChatPolicy policy, Clock clock) {
        this.messages = messages;
        this.rooms = rooms;
        this.policy = policy;
        this.clock = clock;
    }

    @Scheduled(cron = "0 0 * * * *")
    void clear() {
        int deleted = messages.deleteSentBefore(policy.startOfToday(clock.instant()));
        if (deleted > 0) {
            log.info("지난 채팅 {}건을 지움", deleted);
            rooms.clearChat();
        }
    }
}
