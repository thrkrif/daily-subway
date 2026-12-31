package com.dailysubway.chat.message;

import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByRoomAndSentAtGreaterThanEqualAndIdLessThanOrderByIdDesc(
            String room, Instant from, long before, Limit limit);

    @Transactional
    @Modifying
    @Query("delete from ChatMessage m where m.sentAt < :time")
    int deleteSentBefore(Instant time);
}
