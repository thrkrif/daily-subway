package com.dailysubway.room.live;

import java.util.ArrayList;
import java.util.List;

/** 받은 것을 모아 두는 연결. {@link #received()} 는 읽은 것을 비운다. */
class FakeConnection implements Connection {

    private final List<ServerMessage> inbox = new ArrayList<>();
    int pings;
    CloseReason closed;

    @Override
    public void send(ServerMessage message) {
        inbox.add(message);
    }

    @Override
    public void ping() {
        pings++;
    }

    @Override
    public void close(CloseReason reason) {
        closed = reason;
    }

    List<ServerMessage> received() {
        List<ServerMessage> messages = List.copyOf(inbox);
        inbox.clear();
        return messages;
    }

    ServerMessage.Welcome welcome() {
        return (ServerMessage.Welcome) received().getFirst();
    }
}
