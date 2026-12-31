package com.dailysubway.room.live;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonSubTypes.Type;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

/** 화면이 보내는 메시지(API 5.1). 범위를 벗어난 값으로는 만들 수 없다. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @Type(value = ClientMessage.Join.class, name = "join"),
    @Type(value = ClientMessage.Move.class, name = "move"),
    @Type(value = ClientMessage.Sit.class, name = "sit"),
    @Type(value = ClientMessage.Watch.class, name = "watch"),
    @Type(value = ClientMessage.Leave.class, name = "leave"),
    @Type(value = ClientMessage.Ping.class, name = "ping"),
})
sealed interface ClientMessage {

    /** @param resumeKey 처음 타면 {@code null} */
    record Join(String room, String resumeKey) implements ClientMessage {
        public Join {
            require(room != null);
        }
    }

    record Move(Double x, Double y, Integer angle) implements ClientMessage {
        public Move {
            require(x != null && x >= 1 && x <= 58);
            require(y != null && y >= 5 && y <= 13);
            require(angle != null && angle >= 0 && angle < 360);
            // 모두에게 퍼지는 값이라 짧게 줄인다
            x = Math.round(x * 100) / 100.0;
            y = Math.round(y * 100) / 100.0;
        }
    }

    record Sit(Integer seat) implements ClientMessage {
        public Sit {
            require(seat != null && seat >= 0 && seat <= 75);
        }
    }

    /** @param on 창밖을 보기 시작하면 참, 그만 보면 거짓 */
    record Watch(Boolean on) implements ClientMessage {
        public Watch {
            require(on != null);
        }
    }

    record Leave() implements ClientMessage {}

    record Ping() implements ClientMessage {}

    private static void require(boolean valid) {
        if (!valid) {
            throw new IllegalArgumentException("API 5장의 범위를 벗어남");
        }
    }
}
