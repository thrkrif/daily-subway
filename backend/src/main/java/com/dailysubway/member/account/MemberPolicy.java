package com.dailysubway.member.account;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param nameMaxLength 이름의 최대 글자 수(PRD P-02) */
@ConfigurationProperties("subway.member")
record MemberPolicy(int nameMaxLength) {}
