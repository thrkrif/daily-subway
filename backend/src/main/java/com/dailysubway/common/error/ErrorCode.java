package com.dailysubway.common.error;

import org.springframework.http.HttpStatus;

/** 오류 코드. 원본은 API 1장의 표이고, 처음 쓰는 작업에서 여기에 더한다. */
public enum ErrorCode {
    VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "입력이 올바르지 않습니다"),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다"),
    CSRF_INVALID(HttpStatus.FORBIDDEN, "요청을 확인할 수 없습니다"),
    NAME_REQUIRED(HttpStatus.FORBIDDEN, "이름을 먼저 정해야 합니다"),
    CHAT_SUSPENDED(HttpStatus.FORBIDDEN, "채팅이 정지되었습니다"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "대상을 찾을 수 없습니다"),
    NOT_IN_ROOM(HttpStatus.CONFLICT, "지하철에 타고 있지 않습니다"),
    ALREADY_REPORTED(HttpStatus.CONFLICT, "이미 신고한 메시지입니다"),
    SELF_NOT_ALLOWED(HttpStatus.CONFLICT, "자신에게는 할 수 없습니다"),
    CHAT_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "채팅을 너무 자주 보냈습니다"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "서버 오류가 발생했습니다");

    private final HttpStatus status;
    private final String title;

    ErrorCode(HttpStatus status, String title) {
        this.status = status;
        this.title = title;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }
}
