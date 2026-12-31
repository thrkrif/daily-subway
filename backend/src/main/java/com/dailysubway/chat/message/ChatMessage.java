package com.dailysubway.chat.message;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String room;

    private long memberId;

    /** 보낼 때의 이름. 나중에 이름을 바꿔도 그대로다. */
    private String senderName;

    private String content;

    private Instant sentAt;

    protected ChatMessage() {}

    ChatMessage(String room, long memberId, String senderName, String content, Instant sentAt) {
        this.room = room;
        this.memberId = memberId;
        this.senderName = senderName;
        this.content = content;
        this.sentAt = sentAt;
    }

    Long id() {
        return id;
    }

    long memberId() {
        return memberId;
    }

    String senderName() {
        return senderName;
    }

    String content() {
        return content;
    }

    Instant sentAt() {
        return sentAt;
    }
}
