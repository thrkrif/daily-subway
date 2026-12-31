package com.dailysubway.moderation.report;

import com.dailysubway.chat.ChatMessages;
import com.dailysubway.chat.ChatMessages.SentMessage;
import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;
import com.dailysubway.member.Members;
import java.sql.Timestamp;
import java.time.Clock;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** 신고(FR-0401). 채팅은 매일 지우므로 신고할 때 내용을 복사해 둔다(ARCHITECTURE 4.3). */
@Service
class Reports {

    private final JdbcClient jdbc;
    private final ChatMessages messages;
    private final Members members;
    private final Clock clock;

    Reports(JdbcClient jdbc, ChatMessages messages, Members members, Clock clock) {
        this.jdbc = jdbc;
        this.messages = messages;
        this.members = members;
        this.clock = clock;
    }

    void report(long reporterId, long messageId) {
        members.require(reporterId);
        SentMessage message = messages.find(messageId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
        if (message.memberId() == reporterId) {
            throw new ApiException(ErrorCode.SELF_NOT_ALLOWED);
        }
        int saved = jdbc.sql("""
                        INSERT INTO report (message_id, message_content, message_sent_at,
                                            reported_member_id, reporter_member_id, created_at)
                        VALUES (:messageId, :content, :sentAt, :reported, :reporter, :now)
                        ON CONFLICT (reporter_member_id, message_id) DO NOTHING
                        """)
                .param("messageId", message.id())
                .param("content", message.content())
                .param("sentAt", Timestamp.from(message.sentAt()))
                .param("reported", message.memberId())
                .param("reporter", reporterId)
                .param("now", Timestamp.from(clock.instant()))
                .update();
        if (saved == 0) {
            throw new ApiException(ErrorCode.ALREADY_REPORTED);
        }
    }
}
