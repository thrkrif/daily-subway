package com.dailysubway.room.live;

import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.room.live.ClientMessage.Join;
import com.dailysubway.room.live.ClientMessage.Leave;
import com.dailysubway.room.live.ClientMessage.Move;
import com.dailysubway.room.live.ClientMessage.Sit;
import com.dailysubway.room.live.ClientMessage.Watch;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class ClientMessageTest {

    private final MessageCodec codec = new MessageCodec(JsonMapper.builder().build());

    @Test
    @DisplayName("API 5.1 의 메시지를 읽는다")
    void read() {
        assertThat(codec.read("{\"type\":\"join\",\"room\":\"line2\"}")).contains(new Join("line2", null));
        assertThat(codec.read("{\"type\":\"move\",\"x\":13.456,\"y\":9,\"angle\":359}")).contains(new Move(13.46, 9.0, 359));
        assertThat(codec.read("{\"type\":\"sit\",\"seat\":75}")).contains(new Sit(75));
        assertThat(codec.read("{\"type\":\"watch\",\"on\":true}")).contains(new Watch(true));
        assertThat(codec.read("{\"type\":\"leave\"}")).contains(new Leave());
    }

    @ParameterizedTest
    @DisplayName("모르는 메시지와 객차 밖의 값은 버린다")
    @ValueSource(strings = {
        "", "null", "[]", "{", "\"join\"", "{\"x\":1}", "{\"type\":\"fly\"}",
        "{\"type\":\"join\"}",
        "{\"type\":\"move\",\"x\":0.9,\"y\":9,\"angle\":0}",
        "{\"type\":\"move\",\"x\":58.1,\"y\":9,\"angle\":0}",
        "{\"type\":\"move\",\"x\":13,\"y\":4.9,\"angle\":0}",
        "{\"type\":\"move\",\"x\":13,\"y\":13.1,\"angle\":0}",
        "{\"type\":\"move\",\"x\":13,\"y\":9,\"angle\":360}",
        "{\"type\":\"move\",\"x\":13,\"angle\":0}",
        "{\"type\":\"move\",\"x\":\"NaN\",\"y\":9,\"angle\":0}",
        "{\"type\":\"sit\",\"seat\":-1}",
        "{\"type\":\"sit\",\"seat\":76}",
        "{\"type\":\"sit\"}",
        "{\"type\":\"watch\"}",
    })
    void drop(String text) {
        assertThat(codec.read(text)).isEmpty();
    }
}
