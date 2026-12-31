package com.dailysubway.chat.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

import com.dailysubway.room.Rooms;
import com.dailysubway.support.IntegrationTest;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

@IntegrationTest
class PastChatCleanerTest {

    private static final Instant FOUR = Instant.parse("2026-12-31T04:00:00+09:00");

    @Autowired
    ChatMessageRepository messages;

    @Autowired
    ChatPolicy policy;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    @DisplayName("새벽 4시가 되면 그 전의 채팅만 지우고 화면도 비우게 한다. 지울 것이 없으면 알리지 않는다")
    void clear() {
        jdbc.execute("truncate member restart identity cascade");
        jdbc.update("insert into member (public_id, name, created_at) values (gen_random_uuid(), '너구리', now())");
        messages.save(new ChatMessage("line2", 1, "너구리", "어제", FOUR.minusMillis(1)));
        messages.save(new ChatMessage("line2", 1, "너구리", "오늘", FOUR));
        Rooms rooms = mock(Rooms.class);

        cleaner(rooms, FOUR.minusMillis(1)).clear();
        assertThat(messages.count()).isEqualTo(2);

        cleaner(rooms, FOUR).clear();
        cleaner(rooms, FOUR.plusSeconds(3600)).clear();

        assertThat(messages.findAll()).extracting(ChatMessage::content).containsExactly("오늘");
        verify(rooms).clearChat();
        verifyNoMoreInteractions(rooms);
    }

    private PastChatCleaner cleaner(Rooms rooms, Instant now) {
        return new PastChatCleaner(messages, rooms, policy, Clock.fixed(now, ZoneOffset.UTC));
    }
}
