package com.dailysubway.member.account;

import com.dailysubway.member.SocialAccounts;
import com.dailysubway.member.SocialProvider;
import java.time.Clock;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class MemberSocialAccounts implements SocialAccounts {

    private final MemberRepository members;
    private final SocialAccountRepository accounts;
    private final Clock clock;

    MemberSocialAccounts(MemberRepository members, SocialAccountRepository accounts, Clock clock) {
        this.members = members;
        this.accounts = accounts;
        this.clock = clock;
    }

    @Override
    @Transactional
    public long findOrCreateMember(SocialProvider provider, String providerUserId) {
        return accounts.findByProviderAndProviderUserId(provider, providerUserId)
                .orElseGet(() -> join(provider, providerUserId))
                .member()
                .id();
    }

    private SocialAccount join(SocialProvider provider, String providerUserId) {
        Member member = members.save(new Member(UUID.randomUUID(), clock.instant()));
        return accounts.save(new SocialAccount(member, provider, providerUserId));
    }
}
