package com.dailysubway.room.live;

import com.dailysubway.member.MemberRenamed;
import com.dailysubway.member.MemberSignedOut;
import com.dailysubway.member.Members;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PongMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.server.support.HttpSessionHandshakeInterceptor;

/** 연결에서 온 메시지를 방에 전한다(API 5장). */
@Component
class RoomSocketHandler extends TextWebSocketHandler {

    private final RoomProperties policy;
    private final MessageCodec codec;
    private final Members members;
    private final Clock clock;
    private final Map<String, Room> rooms;
    private final Map<String, SocketConnection> connections = new ConcurrentHashMap<>();

    RoomSocketHandler(RoomProperties policy, MessageCodec codec, Members members, Clock clock) {
        this.policy = policy;
        this.codec = codec;
        this.members = members;
        this.clock = clock;
        Identities identities = new Identities(new SecureRandom());
        this.rooms = policy.names().stream()
                .collect(Collectors.toUnmodifiableMap(Function.identity(), name -> new Room(policy, identities)));
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        Instant now = clock.instant();
        RateLimit rateLimit = new RateLimit(policy.messagesPerSecond(), now);
        String sessionId = (String) session.getAttributes().get(HttpSessionHandshakeInterceptor.HTTP_SESSION_ID_ATTR_NAME);
        connections.put(session.getId(), new SocketConnection(session, sessionId, codec, rateLimit, now));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage text) {
        SocketConnection connection = connections.get(session.getId());
        Instant now = clock.instant();
        if (connection == null || !connection.rateLimit.tryAcquire(now)) {
            return;
        }
        codec.read(text.getPayload()).ifPresent(message -> {
            if (connection.room == null) {
                join(connection, whoIs(session), message, now);
            } else {
                connection.room.heard(connection, now);
                handle(connection, message);
            }
        });
    }

    private void join(SocketConnection connection, Boarding who, ClientMessage message, Instant now) {
        if (message instanceof ClientMessage.Join(String name, String resumeKey) && rooms.containsKey(name)) {
            connection.room = rooms.get(name);
            connection.room.join(connection, resumeKey, who, now);
        } else {
            connection.close(CloseReason.WRONG_JOIN);
        }
    }

    private Boarding whoIs(WebSocketSession session) {
        return Optional.ofNullable(Members.idOf(session.getPrincipal()))
                .flatMap(members::find)
                .map(Boarding::of)
                .orElse(Boarding.GUEST);
    }

    @TransactionalEventListener
    void on(MemberRenamed event) {
        rooms.values().forEach(room -> room.rename(event.memberId(), event.publicId().toString(), event.name()));
    }

    @EventListener
    void on(MemberSignedOut event) {
        for (SocketConnection connection : connections.values()) {
            if (event.sessionId().equals(connection.sessionId) && connection.room != null) {
                connection.room.expel(connection, CloseReason.SIGNED_OUT);
            }
        }
    }

    private void handle(SocketConnection connection, ClientMessage message) {
        switch (message) {
            case ClientMessage.Move move -> connection.room.move(connection, move.x(), move.y(), move.angle());
            case ClientMessage.Sit sit -> connection.room.sit(connection, sit.seat());
            case ClientMessage.Leave leave -> {
                connection.room.leave(connection);
                connection.close(CloseReason.LEFT);
            }
            case ClientMessage.Ping ping -> connection.send(new ServerMessage.Pong());
            case ClientMessage.Join again -> { }
        }
    }

    @Override
    protected void handlePongMessage(WebSocketSession session, PongMessage message) {
        SocketConnection connection = connections.get(session.getId());
        if (connection != null && connection.room != null) {
            connection.room.heard(connection, clock.instant());
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        SocketConnection connection = connections.remove(session.getId());
        if (connection == null) {
            return;
        }
        connection.stop();
        if (connection.room != null) {
            connection.room.disconnect(connection, clock.instant());
        }
    }

    @Scheduled(fixedRateString = "${room.broadcast-interval:200ms}")
    void tick() {
        Instant now = clock.instant();
        rooms.values().forEach(room -> room.tick(now));
        for (SocketConnection connection : connections.values()) {
            if (connection.room == null && !now.isBefore(connection.openedAt.plus(policy.joinLimit()))) {
                connection.close(CloseReason.WRONG_JOIN);
            }
        }
    }
}
