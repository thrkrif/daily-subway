package com.dailysubway.room.live;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonSubTypes.Type;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.time.Instant;
import java.util.List;

/** 서버가 화면으로 보내는 메시지(API 5.2). */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @Type(value = ServerMessage.Welcome.class, name = "welcome"),
    @Type(value = ServerMessage.Joined.class, name = "joined"),
    @Type(value = ServerMessage.Left.class, name = "left"),
    @Type(value = ServerMessage.Moves.class, name = "moves"),
    @Type(value = ServerMessage.SeatTaken.class, name = "seatTaken"),
    @Type(value = ServerMessage.Renamed.class, name = "renamed"),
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

    record Renamed(String passengerId, String publicId, String name) implements ServerMessage {}

    record Pong() implements ServerMessage {}
}
