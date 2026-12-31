package com.dailysubway.room.live;

import java.io.IOException;
import java.time.Instant;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PingMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

/**
 * WebSocket 연결 하나. 보낼 것을 줄 세워 두고 전용 스레드 하나가 차례로 보낸다. 받는 쪽이 느려도 방과 다른 승객은 기다리지
 * 않는다.
 */
final class SocketConnection implements Connection {

    /** 밀린 메시지가 이만큼 쌓이면 따라오지 못하는 연결로 보고 끊는다 */
    private static final int BACKLOG = 256;

    private final WebSocketSession session;
    private final MessageCodec codec;
    private final BlockingQueue<Sending> queue = new LinkedBlockingQueue<>(BACKLOG);
    private final Thread sender;

    final RateLimit rateLimit;
    /** 연결할 때의 로그인 세션. 없으면 {@code null} */
    final String sessionId;
    final Instant openedAt;
    /** 탄 방. 아직 타지 않았으면 {@code null} */
    volatile Room room;

    SocketConnection(WebSocketSession session, String sessionId, MessageCodec codec, RateLimit rateLimit, Instant openedAt) {
        this.session = session;
        this.sessionId = sessionId;
        this.codec = codec;
        this.rateLimit = rateLimit;
        this.openedAt = openedAt;
        this.sender = Thread.ofVirtual().name("ws-send-" + session.getId()).start(this::sendInOrder);
    }

    @Override
    public void send(ServerMessage message) {
        enqueue(() -> session.sendMessage(new TextMessage(codec.write(message))));
    }

    @Override
    public void ping() {
        enqueue(() -> session.sendMessage(new PingMessage()));
    }

    /** 앞에 줄 선 메시지를 보낸 뒤 끊는다. */
    @Override
    public void close(CloseReason reason) {
        enqueue(() -> session.close(reason.status()));
    }

    /** 연결이 끊긴 뒤에 부른다. */
    void stop() {
        sender.interrupt();
    }

    private void enqueue(Sending sending) {
        if (!queue.offer(sending)) {
            Thread.ofVirtual().start(() -> closeNow(CloseReason.SILENT.status()));
        }
    }

    private void sendInOrder() {
        try {
            while (session.isOpen()) {
                queue.take().run();
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        } catch (IOException | RuntimeException broken) {
            closeNow(CloseStatus.SERVER_ERROR);
        }
    }

    private void closeNow(CloseStatus status) {
        try {
            session.close(status);
        } catch (IOException | RuntimeException alreadyBroken) {
            // 이미 끊긴 연결이다. 정리는 연결이 끊겼다는 알림에서 한다
        }
    }

    @FunctionalInterface
    private interface Sending {
        void run() throws IOException;
    }
}
