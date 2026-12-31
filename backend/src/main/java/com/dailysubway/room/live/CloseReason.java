package com.dailysubway.room.live;

import org.springframework.web.socket.CloseStatus;

/** 서버가 연결을 끊는 까닭. 4000번대는 화면이 다시 연결하지 않는다(API 5.3). */
enum CloseReason {
    LEFT(CloseStatus.NORMAL),
    TAKEN_OVER(new CloseStatus(4001)),
    /** 로그아웃했거나 탈퇴했다 */
    SIGNED_OUT(new CloseStatus(4002)),
    WRONG_JOIN(new CloseStatus(4004)),
    /** 답이 없거나 받는 속도가 너무 느리다. 화면은 다시 연결한다 */
    SILENT(CloseStatus.GOING_AWAY);

    private final CloseStatus status;

    CloseReason(CloseStatus status) {
        this.status = status;
    }

    CloseStatus status() {
        return status;
    }
}
