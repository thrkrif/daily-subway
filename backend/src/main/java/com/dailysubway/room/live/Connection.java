package com.dailysubway.room.live;

/** 승객에게 보내는 길. 부르는 쪽을 기다리게 하지 않는다. */
interface Connection {

    void send(ServerMessage message);

    /** 살아 있는지 묻는다. 답은 브라우저가 스스로 한다 */
    void ping();

    void close(CloseReason reason);
}
