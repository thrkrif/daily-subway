package com.dailysubway.chat.message;

import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByRoomAndSentAtGreaterThanEqualAndIdLessThanOrderByIdDesc(
            String room, Instant from, long before, Limit limit);
}
