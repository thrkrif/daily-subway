package com.dailysubway.chat.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.willAnswer;
import static org.mockito.BDDMockito.willThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;
import com.dailysubway.member.MemberProfile;
import com.dailysubway.member.Members;
import com.dailysubway.room.ChatLine;
import com.dailysubway.room.Rooms;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.test.util.ReflectionTestUtils;

class ChatServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-31T00:10:00Z");
    private static final MemberProfile MEMBER = new MemberProfile(1, UUID.randomUUID(), "졸린 너구리", null);

    private final ChatPolicy policy = new ChatPolicy(60, 5, Duration.ofSeconds(10), LocalTime.of(4, 0));
    private final ChatMessageRepository messages = mock(ChatMessageRepository.class);
    private final Members members = mock(Members.class);
    private final Rooms rooms = mock(Rooms.class);
    private final ChatService chat = new ChatService(
            messages, members, rooms, policy, new SendingLimit(policy), Clock.fixed(NOW, ZoneOffset.UTC));

    @BeforeEach
    void aboard() {
        given(members.require(1)).willReturn(MEMBER);
        given(rooms.exists("line2")).willReturn(true);
        given(rooms.isAboard("line2", 1)).willReturn(true);
        willAnswer(call -> {
            ChatMessage message = call.getArgument(0);
            ReflectionTestUtils.setField(message, "id", 1024L);
            return message;
        }).given(messages).save(any());
    }

    @Test
    @DisplayName("저장한 뒤에 방에 알린다")
    void send() {
        ChatLine line = chat.send(1, "line2", "  오늘도 힘내요 ");

        assertThat(line).isEqualTo(new ChatLine(1024, MEMBER.publicId(), "졸린 너구리", "오늘도 힘내요", NOW));
        InOrder order = inOrder(messages, rooms);
        order.verify(messages).save(any());
        order.verify(rooms).say("line2", 1, line);
    }

    @Test
    @DisplayName("저장하지 못하면 방에 알리지 않는다")
    void notSaved() {
        willThrow(new IllegalStateException("DB 끊김")).given(messages).save(any());

        assertThatThrownBy(() -> chat.send(1, "line2", "안녕")).isInstanceOf(IllegalStateException.class);

        verify(rooms, never()).say(any(), anyLong(), any());
    }

    @Test
    @DisplayName("정지된 회원, 없는 방, 타지 않은 사람, 너무 긴 글을 거절하고, 거절한 것은 빈도에 세지 않는다")
    void reject() {
        assertRejected("NOT_FOUND", "line1", "안녕");
        assertRejected("VALIDATION_FAILED", "line2", "가".repeat(61));
        for (int i = 0; i < 5; i++) {
            assertRejected("VALIDATION_FAILED", "line2", " ");
        }
        given(rooms.isAboard("line2", 1)).willReturn(false);
        assertRejected("NOT_IN_ROOM", "line2", "안녕");
        given(members.require(1)).willReturn(new MemberProfile(1, MEMBER.publicId(), "졸린 너구리", NOW.plusSeconds(60)));
        assertRejected("CHAT_SUSPENDED", "line2", "안녕");

        aboard();
        chat.send(1, "line2", "가".repeat(60));
    }

    @Test
    @DisplayName("너무 자주 보내면 거절한다")
    void tooOften() {
        for (int i = 0; i < 5; i++) {
            chat.send(1, "line2", "안녕");
        }

        assertRejected("CHAT_RATE_LIMITED", "line2", "안녕");
    }

    private void assertRejected(String code, String room, String content) {
        assertThatThrownBy(() -> chat.send(1, room, content))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo(ErrorCode.valueOf(code)));
    }
}
