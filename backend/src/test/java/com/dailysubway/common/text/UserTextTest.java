package com.dailysubway.common.text;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.dailysubway.common.error.ApiException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class UserTextTest {

    @Test
    @DisplayName("앞뒤 공백을 떼고, 길이는 글자(코드 포인트)로 센다")
    void clean() {
        assertThat(UserText.clean("  졸린 너구리　", 10)).isEqualTo("졸린 너구리");
        assertThat(UserText.clean("가나다라마바사아자차", 10)).hasSize(10);
        assertThat(UserText.clean("😀😀😀", 3)).isEqualTo("😀😀😀");
        assertThat(UserText.clean("👨‍👩‍👧", 5)).isEqualTo("👨‍👩‍👧");
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {
        "", "   ", "\u3164", "\u200d", "가나다라마바사아자차카", "두\n줄", "탭\t사이", "a\u0000b", "거꾸로\u202e", "숨은\u200b글자", "줄\u2028바꿈",
        "반쪽\ud83d"
    })
    @DisplayName("비었거나, 길거나, 보이지 않는 글자가 섞인 글을 거절한다")
    void reject(String text) {
        assertThatThrownBy(() -> UserText.clean(text, 10)).isInstanceOf(ApiException.class).hasMessage("VALIDATION_FAILED");
    }
}
