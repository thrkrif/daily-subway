package com.dailysubway.common.error;

/** 화면이 {@code code} 로 갈라 처리할 오류. {@link ApiExceptionHandler} 가 응답으로 바꾼다. */
public class ApiException extends RuntimeException {

    private final ErrorCode code;

    public ApiException(ErrorCode code) {
        super(code.name());
        this.code = code;
    }

    public ErrorCode code() {
        return code;
    }
}
