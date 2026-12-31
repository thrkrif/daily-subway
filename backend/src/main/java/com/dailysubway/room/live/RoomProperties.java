package com.dailysubway.room.live;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param names 탈 수 있는 방(PRD P-01)
 * @param resumeWindow 연결이 끊긴 승객을 남겨 두는 시간(PRD P-10)
 * @param broadcastInterval 바뀐 위치를 모아 보내는 주기
 * @param pingInterval 연결이 살아 있는지 묻는 주기
 * @param silenceLimit 이 시간 동안 아무 소식이 없으면 끊긴 것으로 본다
 * @param joinLimit 연결하고 이 안에 타지 않으면 끊는다
 * @param messagesPerSecond 연결 하나에서 1초에 받는 메시지 수. 넘는 것은 버린다
 */
@ConfigurationProperties("room")
record RoomProperties(
        @DefaultValue("line2") List<String> names,
        @DefaultValue("10s") Duration resumeWindow,
        @DefaultValue("200ms") Duration broadcastInterval,
        @DefaultValue("15s") Duration pingInterval,
        @DefaultValue("40s") Duration silenceLimit,
        @DefaultValue("10s") Duration joinLimit,
        @DefaultValue("20") int messagesPerSecond) {}
