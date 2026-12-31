package com.dailysubway.room;

/** 다른 모듈이 방에 묻고 알리는 길. */
public interface Rooms {

    boolean exists(String room);

    /** 그 방에 타고 있는지. 연결이 잠깐 끊겨 돌아오기를 기다리는 동안(PRD P-10)도 타고 있는 것이다 */
    boolean isAboard(String room, long memberId);

    /** 그 방의 모두에게 채팅을 보낸다. */
    void say(String room, long memberId, ChatLine chat);

    /** 하루가 끝났다. 모든 방의 화면에서 채팅을 비운다. */
    void clearChat();
}
