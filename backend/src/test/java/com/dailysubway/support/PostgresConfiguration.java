package com.dailysubway.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** 컨테이너를 빈으로 두어 Spring 이 재사용하는 컨텍스트와 수명을 맞춘다. */
@TestConfiguration(proxyBeanMethods = false)
class PostgresConfiguration {

    /** 버전은 compose.yaml 과 맞춘다. */
    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:18-alpine");
    }
}
