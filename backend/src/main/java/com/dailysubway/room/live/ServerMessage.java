package com.dailysubway.room.live;

import com.dailysubway.room.ChatLine;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonSubTypes.Type;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** 서버가 화면으로 보내는 메시지(API 5.2). */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @Type(value = ServerMessage.Welcome.class, name = "welcome"),
    @Type(value = ServerMessage.Joined.class, name = "joined"),
    @Type(value = ServerMessage.Left.class, name = "left"),
    @Type(value = ServerMessage.Moves.class, name = "moves"),
    @Type(value = ServerMessage.SeatTaken.class, name = "seatTaken"),
    @Type(value = ServerMessage.Watching.class, name = "watching"),
    @Type(value = ServerMessage.Renamed.class, name = "renamed"),
    @Type(value = ServerMessage.Chat.class, name = "chat"),
    @Type(value = ServerMessage.ChatCleared.class, name = "chatCleared"),
    @Type(value = ServerMessage.Pong.class, name = "pong"),
})
sealed interface ServerMessage {

    record Welcome(String passengerId, String resumeKey, Instant serverTime, List<Passenger> passengers)
            implements ServerMessage {}

    record Joined(Passenger passenger) implements ServerMessage {}

    record Left(String passengerId) implements ServerMessage {}

    record Moves(List<Item> items) implements ServerMessage {

        record Item(String passengerId, double x, double y, int angle, Integer seat) {

            static Item of(Passenger p) {
                return new Item(p.passengerId(), p.x(), p.y(), p.angle(), p.seat());
            }
        }
    }

    record SeatTaken(int seat) implements ServerMessage {}

    record Watching(String passengerId, boolean on) implements ServerMessage {}

    record Renamed(String passengerId, String publicId, String name) implements ServerMessage {}

    /** @param passengerId 말풍선을 띄울 승객. 그사이 내렸으면 {@code null} */
    record Chat(long id, UUID publicId, String name, String content, Instant sentAt, String passengerId)
            implements ServerMessage {

        static Chat of(ChatLine line, String passengerId) {
            return new Chat(line.id(), line.publicId(), line.name(), line.content(), line.sentAt(), passengerId);
        }
    }

    record ChatCleared() implements ServerMessage {}

    record Pong() implements ServerMessage {}
}
