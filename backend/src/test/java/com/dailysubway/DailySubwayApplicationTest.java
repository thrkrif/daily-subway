package com.dailysubway;

import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.support.IntegrationTest;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@IntegrationTest
class DailySubwayApplicationTest {

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    Flyway flyway;

    @Autowired
    MockMvcTester mvc;

    @Test
    @DisplayName("PostgreSQL 18 에 Flyway 를 적용하고 기동한다")
    void starts() {
        assertThat(jdbc.queryForObject("show server_version", String.class)).startsWith("18.");
        assertThat(flyway.validateWithResult().validationSuccessful).isTrue();
        assertThat(flyway.info().pending()).isEmpty();
    }

    @Test
    @DisplayName("상태 확인 주소가 DB 까지 확인한다")
    void health() {
        assertThat(mvc.get().uri("/actuator/health")).hasStatusOk()
                .bodyJson().extractingPath("$.status").isEqualTo("UP");
    }
}
