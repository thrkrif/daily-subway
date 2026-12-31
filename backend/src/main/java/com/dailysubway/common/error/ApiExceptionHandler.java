package com.dailysubway.common.error;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** 모든 오류를 API 1장의 형식(RFC 9457 + {@code code})으로 바꾼다. */
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler
    ResponseEntity<Object> handleApiException(ApiException ex, WebRequest request) {
        ProblemDetail body = problemOf(ex.code());
        ex.details().forEach(body::setProperty);
        return handleExceptionInternal(ex, body, ex.headers(), ex.code().status(), request);
    }

    @ExceptionHandler
    ResponseEntity<Object> handleUnexpected(Exception ex, WebRequest request) {
        log.error("처리하지 못한 오류", ex);
        ErrorCode code = ErrorCode.INTERNAL_ERROR;
        return handleExceptionInternal(ex, problemOf(code), new HttpHeaders(), code.status(), request);
    }

    private static ProblemDetail problemOf(ErrorCode code) {
        ProblemDetail body = ProblemDetail.forStatus(code.status());
        apply(body, code);
        return body;
    }

    /** Spring MVC 가 스스로 만든 오류에도 코드를 붙인다. 표에 없는 것(405, 415 등)은 코드 없이 보낸다. */
    @Override
    protected ResponseEntity<Object> createResponseEntity(
            Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        if (body instanceof ProblemDetail problem
                && (problem.getProperties() == null || !problem.getProperties().containsKey("code"))) {
            switch (status.value()) {
                case 400 -> apply(problem, ErrorCode.VALIDATION_FAILED);
                case 404 -> apply(problem, ErrorCode.NOT_FOUND);
                case 500 -> apply(problem, ErrorCode.INTERNAL_ERROR);
                default -> { }
            }
        }
        return super.createResponseEntity(body, headers, status, request);
    }

    private static void apply(ProblemDetail problem, ErrorCode code) {
        problem.setTitle(code.title());
        problem.setDetail(null);
        problem.setProperty("code", code.name());
    }
}
