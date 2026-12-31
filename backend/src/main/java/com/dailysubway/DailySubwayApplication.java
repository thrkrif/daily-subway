package com.dailysubway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/** 정책 수치(PRD 9장)는 각 모듈의 {@code @ConfigurationProperties("subway.<모듈>")} 로 받는다. */
@SpringBootApplication
@ConfigurationPropertiesScan
public class DailySubwayApplication {

    public static void main(String[] args) {
        SpringApplication.run(DailySubwayApplication.class, args);
    }
}
