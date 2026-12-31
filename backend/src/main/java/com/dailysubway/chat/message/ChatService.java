package com.dailysubway.chat.message;

import com.dailysubway.chat.ChatMessages;
import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;
import com.dailysubway.common.text.UserText;
import com.dailysubway.member.MemberProfile;
import com.dailysubway.member.Members;
import com.dailysubway.room.ChatLine;
import com.dailysubway.room.Rooms;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/** 채팅 보내기와 읽기(ARCHITECTURE 4.3). */
@Service
class ChatService implements ChatMessages {

    static final int MAX_PAGE_SIZE = 100;

    private final ChatMessageRepository messages;
    private final Members members;
    private final Rooms rooms;
    private final ChatPolicy policy;
    private final SendingLimit limit;
    private final Clock clock;

    ChatService(
            ChatMessageRepository messages,
            Members members,
            Rooms rooms,
            ChatPolicy policy,
            SendingLimit limit,
            Clock clock) {
        this.messages = messages;
        this.members = members;
        this.rooms = rooms;
        this.policy = policy;
        this.limit = limit;
        this.clock = clock;
    }

    /** 트랜잭션으로 묶지 않는다. 저장이 커밋된 뒤에만 방에 알려야 하기 때문이다. */
    ChatLine send(long memberId, String room, String content) {
        MemberProfile sender = members.require(memberId);
        if (sender.chatSuspendedUntil() != null) {
            throw new ApiException(ErrorCode.CHAT_SUSPENDED, Map.of("until", sender.chatSuspendedUntil()));
        }
        requireRoom(room);
        if (!rooms.isAboard(room, memberId)) {
            throw new ApiException(ErrorCode.NOT_IN_ROOM);
        }
        String clean = UserText.clean(content, policy.maxLength());
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        limit.tryAcquire(memberId, now).ifPresent(wait -> {
            throw ApiException.retryAfter(ErrorCode.CHAT_RATE_LIMITED, wait);
        });

        ChatMessage saved = messages.save(new ChatMessage(room, memberId, sender.name(), clean, now));
        ChatLine line = lineOf(saved, sender.publicId());
        rooms.say(room, memberId, line);
        return line;
    }

    /** 오늘 채팅을 최근 것부터. */
    Page read(String room, long before, int size) {
        requireRoom(room);
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED);
        }
        // 하나 더 읽어 다음 쪽이 있는지 본다
        List<ChatMessage> found = messages.findByRoomAndSentAtGreaterThanEqualAndIdLessThanOrderByIdDesc(
                room, policy.startOfToday(clock.instant()), before, Limit.of(size + 1));
        List<ChatMessage> page = found.subList(0, Math.min(size, found.size()));
        Map<Long, MemberProfile> senders = members.findAll(page.stream().map(ChatMessage::memberId).toList());
        return new Page(
                page.stream()
                        // 읽는 사이에 탈퇴한 회원의 채팅은 곧 지워질 것이다
                        .filter(message -> senders.containsKey(message.memberId()))
                        .map(message -> lineOf(message, senders.get(message.memberId()).publicId()))
                        .toList(),
                found.size() > size ? page.getLast().id() : null);
    }

    @Override
    public Optional<SentMessage> find(long messageId) {
        return messages.findById(messageId)
                .filter(message -> !message.sentAt().isBefore(policy.startOfToday(clock.instant())))
                .map(message -> new SentMessage(message.id(), message.memberId(), message.content(), message.sentAt()));
    }

    private void requireRoom(String room) {
        if (!rooms.exists(room)) {
            throw new ApiException(ErrorCode.NOT_FOUND);
        }
    }

    private static ChatLine lineOf(ChatMessage message, UUID publicId) {
        return new ChatLine(message.id(), publicId, message.senderName(), message.content(), message.sentAt());
    }

    /** @param nextBefore 다음 쪽을 읽을 때 넘길 값. 더 없으면 {@code null} */
    record Page(List<ChatLine> items, Long nextBefore) {}
}
