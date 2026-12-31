package com.dailysubway.member.account;

import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;
import com.dailysubway.common.text.UserText;
import com.dailysubway.member.MemberLeft;
import com.dailysubway.member.MemberProfile;
import com.dailysubway.member.MemberRenamed;
import com.dailysubway.member.Members;
import java.time.Clock;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class MemberDirectory implements Members {

    private final MemberRepository members;
    private final MemberPolicy policy;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    MemberDirectory(MemberRepository members, MemberPolicy policy, ApplicationEventPublisher events, Clock clock) {
        this.members = members;
        this.policy = policy;
        this.events = events;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MemberProfile> find(long memberId) {
        return members.findById(memberId).map(member -> member.profileAt(clock.instant()));
    }

    @Override
    @Transactional(readOnly = true)
    public MemberProfile require(long memberId) {
        MemberProfile profile = find(memberId).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED));
        if (profile.name() == null) {
            throw new ApiException(ErrorCode.NAME_REQUIRED);
        }
        return profile;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MemberProfile> findByPublicId(UUID publicId) {
        return members.findByPublicId(publicId).map(member -> member.profileAt(clock.instant()));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, MemberProfile> findAll(Collection<Long> memberIds) {
        return members.findAllById(Set.copyOf(memberIds)).stream()
                .collect(Collectors.toMap(Member::id, member -> member.profileAt(clock.instant())));
    }

    /** 채팅, 차단, 소셜 계정은 함께 지워지고 신고 기록에서는 누구였는지만 지워진다(DATA-MODEL 2장의 외래키). */
    @Transactional
    void leave(long memberId) {
        members.deleteById(memberId);
        events.publishEvent(new MemberLeft(memberId));
    }

    @Transactional
    void rename(long memberId, String name) {
        String clean = UserText.clean(name, policy.nameMaxLength());
        Member member = members.findById(memberId).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED));
        member.rename(clean);
        events.publishEvent(new MemberRenamed(memberId, member.publicId(), clean));
    }
}
