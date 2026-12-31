package com.dailysubway.room;

import java.time.Instant;
import java.util.UUID;

/**
 * 채팅 한 건. REST 와 WebSocket 에서 같은 모양이다(API 4장).
 *
 * @param publicId 보낸 회원의 공개 ID
 * @param name 보낼 때의 이름
 */
public record ChatLine(long id, UUID publicId, String name, String content, Instant sentAt) {}
