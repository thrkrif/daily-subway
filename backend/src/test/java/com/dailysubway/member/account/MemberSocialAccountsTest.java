package com.dailysubway.member.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.dailysubway.member.SocialAccounts;
import com.dailysubway.member.SocialProvider;
import com.dailysubway.support.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;

@IntegrationTest
@ExtendWith(OutputCaptureExtension.class)
class MemberSocialAccountsTest {

    @Autowired
    SocialAccounts socialAccounts;

    @Autowired
    MemberDirectory members;

    @Autowired
    SocialAccountRepository repository;

    @Test
    @DisplayName("이름을 정해야 회원 권한이 생긴다")
    void nameRequired() {
        long id = socialAccounts.findOrCreateMember(SocialProvider.GOOGLE, "name-required");
        assertThatThrownBy(() -> members.require(id)).hasMessage("NAME_REQUIRED");

        members.rename(id, "졸린 너구리");

        assertThat(members.require(id).name()).isEqualTo("졸린 너구리");
        assertThatThrownBy(() -> members.require(-1)).hasMessage("UNAUTHENTICATED");
    }

    @Test
    @DisplayName("동시에 처음 로그인해 겹치면 DB 가 막고, 로그에 계정 번호를 남기지 않는다")
    void duplicate(CapturedOutput output) {
        socialAccounts.findOrCreateMember(SocialProvider.KAKAO, "5098765432");
        SocialAccount first =
                repository.findByProviderAndProviderUserId(SocialProvider.KAKAO, "5098765432").orElseThrow();

        assertThatThrownBy(() -> repository.saveAndFlush(
                new SocialAccount(first.member(), SocialProvider.KAKAO, "5098765432")))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageNotContaining("5098765432");
        assertThat(output.getAll()).doesNotContain("5098765432");
    }
}
