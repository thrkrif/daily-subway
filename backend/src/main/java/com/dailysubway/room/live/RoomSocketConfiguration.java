package com.dailysubway.room.live;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration(proxyBeanMethods = false)
@EnableWebSocket
@EnableScheduling
@EnableConfigurationProperties(RoomProperties.class)
class RoomSocketConfiguration implements WebSocketConfigurer {

    private final RoomSocketHandler handler;

    RoomSocketConfiguration(RoomSocketHandler handler) {
        this.handler = handler;
    }

    /** 허용할 출처를 적지 않으면 같은 출처의 연결만 받는다(ARCHITECTURE 6장). */
    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws");
    }
}
