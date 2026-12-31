package com.dailysubway.moderation.block;

import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;
import com.dailysubway.member.MemberProfile;
import com.dailysubway.member.Members;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** 차단(FR-0402, FR-0405). 서버는 목록만 알고, 숨기는 일은 화면이 한다(ARCHITECTURE 4.3). */
@Service
class Blocks {

    private final JdbcClient jdbc;
    private final Members members;
    private final Clock clock;

    Blocks(JdbcClient jdbc, Members members, Clock clock) {
        this.jdbc = jdbc;
        this.members = members;
        this.clock = clock;
    }

    /** 최근에 차단한 사람부터. */
    List<MemberProfile> list(long memberId) {
        members.require(memberId);
        List<Long> blocked = jdbc.sql("""
                        SELECT blocked_member_id FROM block
                        WHERE blocker_member_id = :me ORDER BY created_at DESC, blocked_member_id
                        """)
                .param("me", memberId)
                .query(Long.class)
                .list();
        Map<Long, MemberProfile> profiles = members.findAll(blocked);
        return blocked.stream().map(profiles::get).filter(Objects::nonNull).toList();
    }

    void block(long memberId, UUID publicId) {
        members.require(memberId);
        long target = members.findByPublicId(publicId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND))
                .id();
        if (target == memberId) {
            throw new ApiException(ErrorCode.SELF_NOT_ALLOWED);
        }
        jdbc.sql("""
                        INSERT INTO block (blocker_member_id, blocked_member_id, created_at)
                        VALUES (:me, :target, :now) ON CONFLICT DO NOTHING
                        """)
                .param("me", memberId)
                .param("target", target)
                .param("now", Timestamp.from(clock.instant()))
                .update();
    }

    void unblock(long memberId, UUID publicId) {
        members.require(memberId);
        members.findByPublicId(publicId).ifPresent(target -> jdbc.sql(
                        "DELETE FROM block WHERE blocker_member_id = :me AND blocked_member_id = :target")
                .param("me", memberId)
                .param("target", target.id())
                .update());
    }
}
