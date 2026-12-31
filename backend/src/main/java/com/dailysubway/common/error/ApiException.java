package com.dailysubway.common.error;

import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpHeaders;

/** 화면이 {@code code} 로 갈라 처리할 오류. {@link ApiExceptionHandler} 가 응답으로 바꾼다. */
public class ApiException extends RuntimeException {

    private final ErrorCode code;
    private final transient Map<String, Object> details;
    private final transient HttpHeaders headers;

    public ApiException(ErrorCode code) {
        this(code, Map.of());
    }

    /** @param details 응답에 {@code code} 와 함께 실을 값 */
    public ApiException(ErrorCode code, Map<String, Object> details) {
        this(code, details, new HttpHeaders());
    }

    private ApiException(ErrorCode code, Map<String, Object> details, HttpHeaders headers) {
        super(code.name());
        this.code = code;
        this.details = details;
        this.headers = headers;
    }

    /** 기다리면 되는 오류. {@code Retry-After} 에 초를 올려 적는다. */
    public static ApiException retryAfter(ErrorCode code, Duration wait) {
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.RETRY_AFTER, String.valueOf(wait.plusSeconds(1).minusNanos(1).toSeconds()));
        return new ApiException(code, Map.of(), headers);
    }

    public ErrorCode code() {
        return code;
    }

    Map<String, Object> details() {
        return details;
    }

    HttpHeaders headers() {
        return headers;
    }
}
