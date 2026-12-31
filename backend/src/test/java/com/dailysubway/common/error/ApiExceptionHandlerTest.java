package com.dailysubway.common.error;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 오류 형식만 본다. 로그인 설정은 빼고 띄운다. */
@WebMvcTest(
        controllers = ApiExceptionHandlerTest.SampleController.class,
        excludeFilters = @ComponentScan.Filter(type = FilterType.REGEX, pattern = "com\\.dailysubway\\.auth\\..*"))
@AutoConfigureMockMvc(addFilters = false)
@Import(ApiExceptionHandlerTest.SampleController.class)
class ApiExceptionHandlerTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    @DisplayName("ApiException 은 상태와 코드가 담긴 problem details 가 된다")
    void apiException() {
        assertProblem(mvc.get().uri("/sample/missing").exchange(), 404, "NOT_FOUND");
    }

    @Test
    @DisplayName("입력 검사에 걸리면 VALIDATION_FAILED")
    void validation() {
        assertProblem(post("{\"name\":\" \"}"), 400, "VALIDATION_FAILED");
    }

    @Test
    @DisplayName("읽을 수 없는 JSON 도 VALIDATION_FAILED")
    void brokenJson() {
        assertProblem(post("{"), 400, "VALIDATION_FAILED");
    }

    @Test
    @DisplayName("없는 주소는 NOT_FOUND")
    void unknownPath() {
        assertProblem(mvc.get().uri("/nowhere").exchange(), 404, "NOT_FOUND");
    }

    @Test
    @DisplayName("예상하지 못한 오류는 원인을 응답에 싣지 않는다")
    void unexpected() throws Exception {
        MvcTestResult result = mvc.get().uri("/sample/broken").exchange();

        assertProblem(result, 500, "INTERNAL_ERROR");
        assertThat(result.getResponse().getContentAsString()).doesNotContain("비밀");
    }

    @Test
    @DisplayName("표에 없는 오류는 코드 없이 같은 형식으로 보낸다")
    void methodNotAllowed() {
        assertThat(mvc.delete().uri("/sample/missing").exchange())
                .hasStatus(405)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson().doesNotHavePath("$.code");
    }

    private MvcTestResult post(String body) {
        return mvc.post().uri("/sample").contentType(MediaType.APPLICATION_JSON).content(body).exchange();
    }

    private static void assertProblem(MvcTestResult result, int status, String code) {
        assertThat(result)
                .hasStatus(status)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson().extractingPath("$.code").isEqualTo(code);
    }

    @RestController
    static class SampleController {

        record Input(@NotBlank String name) {}

        @GetMapping("/sample/missing")
        void missing() {
            throw new ApiException(ErrorCode.NOT_FOUND);
        }

        @GetMapping("/sample/broken")
        void broken() {
            throw new IllegalStateException("비밀");
        }

        @PostMapping("/sample")
        void create(@Valid @RequestBody Input input) {}
    }
}
