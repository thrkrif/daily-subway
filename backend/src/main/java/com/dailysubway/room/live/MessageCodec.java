package com.dailysubway.room.live;

import java.util.Optional;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Component
class MessageCodec {

    private final JsonMapper json;

    MessageCodec(JsonMapper json) {
        this.json = json;
    }

    String write(ServerMessage message) {
        return json.writerFor(ServerMessage.class).writeValueAsString(message);
    }

    /** 모르는 종류, 깨진 글, 범위를 벗어난 값은 비어 있다. */
    Optional<ClientMessage> read(String text) {
        try {
            return Optional.ofNullable(json.readValue(text, ClientMessage.class));
        } catch (JacksonException unreadable) {
            return Optional.empty();
        }
    }
}
