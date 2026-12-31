package com.dailysubway.room.live;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.dailysubway.support.IntegrationTest;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 실제 연결로 확인한다. 방의 규칙은 {@link RoomTest} 가 맡는다. */
@IntegrationTest
class RoomSocketTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    int port;

    private final List<Client> clients = new ArrayList<>();

    @AfterEach
    void leaveAll() {
        clients.forEach(client -> client.trySend("{\"type\":\"leave\"}"));
    }

    @Test
    @DisplayName("연결 두 개로 타고, 움직이고, 앉고, 내린다")
    void ride() throws Exception {
        Client a = connect();
        JsonNode first = a.join(null);
        Client b = connect();
        JsonNode second = b.join(null);
        assertThat(second.get("passengers")).hasSize(2);
        assertThat(second.get("serverTime").asString()).endsWith("Z");
        assertThat(a.next("joined").at("/passenger/passengerId")).isEqualTo(second.get("passengerId"));

        a.send("{\"type\":\"move\",\"x\":20.5,\"y\":8,\"angle\":90}");
        JsonNode moved = b.next("moves").at("/items/0");
        assertThat(moved.get("passengerId")).isEqualTo(first.get("passengerId"));
        assertThat(moved.get("x").asDouble()).isEqualTo(20.5);
        assertThat(moved.get("seat").isNull()).isTrue();

        a.send("{\"type\":\"sit\",\"seat\":7}");
        assertThat(b.next("moves").at("/items/0/seat").asInt()).isEqualTo(7);
        b.send("{\"type\":\"sit\",\"seat\":7}");
        assertThat(b.next("seatTaken").get("seat").asInt()).isEqualTo(7);

        a.send("{\"type\":\"watch\",\"on\":true}");
        JsonNode watching = b.next("watching");
        assertThat(watching.get("passengerId")).isEqualTo(first.get("passengerId"));
        assertThat(watching.get("on").asBoolean()).isTrue();

        a.send("{\"type\":\"leave\"}");
        assertThat(b.next("left").get("passengerId")).isEqualTo(first.get("passengerId"));
        assertThat(a.closed().getCode()).isEqualTo(1000);
    }

    @Test
    @DisplayName("끊긴 뒤 같은 키로 돌아오면 같은 승객이다")
    void resume() throws Exception {
        Client a = connect();
        JsonNode before = a.join(null);
        a.session.close();
        a.closed();

        JsonNode after = connect().join(before.get("resumeKey").asString());

        assertThat(after.get("passengerId")).isEqualTo(before.get("passengerId"));
    }

    @Test
    @DisplayName("모르는 메시지는 버리고 ping 에는 pong 으로 답한다")
    void ping() throws Exception {
        Client a = connect();
        a.join(null);

        a.send("{\"type\":\"unknown\"}");
        a.send("깨진 글");
        a.send("{\"type\":\"ping\"}");

        a.next("pong");
    }

    @Test
    @DisplayName("없는 방이거나 타지 않고 다른 메시지를 보내면 4004 로 끊는다")
    void wrongJoin() throws Exception {
        Client noRoom = connect();
        noRoom.send("{\"type\":\"join\",\"room\":\"line1\"}");
        Client noJoin = connect();
        noJoin.send("{\"type\":\"ping\"}");

        assertThat(noRoom.closed().getCode()).isEqualTo(4004);
        assertThat(noJoin.closed().getCode()).isEqualTo(4004);
    }

    @Test
    @DisplayName("다른 출처의 연결을 거절하고, 프록시(Caddy) 뒤에서는 방문자가 연 주소와 견준다")
    void origin() throws Exception {
        assertThatThrownBy(() -> connect("https://evil.example", null)).hasStackTraceContaining("403");
        assertThatThrownBy(() -> connect("https://localhost", null)).hasStackTraceContaining("403");

        connect("http://localhost:8000", "http://localhost:8000").join(null);
        connect("https://subway.example", "https://subway.example").join(null);
        assertThatThrownBy(() -> connect("https://evil.example", "https://subway.example")).hasStackTraceContaining("403");
    }

    private Client connect() throws Exception {
        return connect("http://localhost:" + port, null);
    }

    /** @param visited 프록시 뒤라면 방문자가 연 주소 */
    private Client connect(String origin, String visited) throws Exception {
        WebSocketHttpHeaders headers = new WebSocketHttpHeaders();
        headers.setOrigin(origin);
        if (visited != null) {
            URI address = URI.create(visited);
            headers.add("X-Forwarded-Proto", address.getScheme());
            headers.add("X-Forwarded-Host", address.getAuthority());
        }
        Client client = new Client();
        client.session = new StandardWebSocketClient()
                .execute(client, headers, URI.create("ws://localhost:" + port + "/ws"))
                .get(5, TimeUnit.SECONDS);
        clients.add(client);
        return client;
    }

    private static class Client extends TextWebSocketHandler {

        private final BlockingQueue<JsonNode> inbox = new LinkedBlockingQueue<>();
        private final CompletableFuture<CloseStatus> closed = new CompletableFuture<>();
        private WebSocketSession session;

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) {
            inbox.add(JSON.readTree(message.getPayload()));
        }

        @Override
        public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
            closed.complete(status);
        }

        void send(String text) throws Exception {
            session.sendMessage(new TextMessage(text));
        }

        void trySend(String text) {
            try {
                send(text);
            } catch (Exception alreadyClosed) {
                // 테스트 안에서 이미 내렸다
            }
        }

        JsonNode join(String resumeKey) throws Exception {
            send(JSON.writeValueAsString(new ClientJoin("join", "line2", resumeKey)));
            return next("welcome");
        }

        /** 다른 테스트의 승객 소식은 건너뛰고 그 종류의 메시지를 기다린다 */
        JsonNode next(String type) throws Exception {
            while (true) {
                JsonNode message = inbox.poll(5, TimeUnit.SECONDS);
                assertThat(message).as(type + " 메시지").isNotNull();
                if (message.get("type").asString().equals(type)) {
                    return message;
                }
            }
        }

        CloseStatus closed() throws Exception {
            return closed.get(5, TimeUnit.SECONDS);
        }
    }

    private record ClientJoin(String type, String room, String resumeKey) {}
}
