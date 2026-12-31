package com.dailysubway.common.text;

import com.dailysubway.common.error.ApiException;
import com.dailysubway.common.error.ErrorCode;

/** 사용자가 쓴 한 줄 글(이름, 채팅). 다른 사람의 화면에 그대로 보이므로 여기서 거른다(API 3·4장). */
public final class UserText {

    /** 이모지 여럿을 하나로 잇는 글자. 보이지 않지만 있어야 한다 */
    private static final int EMOJI_JOINER = 0x200D;

    private UserText() {}

    /** 앞뒤 공백을 뗀 글. 비었거나, 너무 길거나, 줄바꿈과 보이지 않는 글자가 있으면 {@code VALIDATION_FAILED} */
    public static String clean(String text, int maxLength) {
        String clean = text == null ? "" : text.strip();
        int length = clean.codePointCount(0, clean.length());
        if (length > maxLength
                || !clean.codePoints().allMatch(UserText::isAllowed)
                || clean.codePoints().allMatch(UserText::isInvisible)) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED);
        }
        return clean;
    }

    private static boolean isAllowed(int codePoint) {
        return switch (Character.getType(codePoint)) {
            case Character.CONTROL, Character.LINE_SEPARATOR, Character.PARAGRAPH_SEPARATOR,
                    Character.SURROGATE, Character.PRIVATE_USE, Character.UNASSIGNED -> false;
            case Character.FORMAT -> codePoint == EMOJI_JOINER;
            default -> true;
        };
    }

    /** 빈칸으로만 보이는 글자. 한글 채움 문자(U+3164 등)는 빈 이름을 만드는 데 쓰인다. */
    private static boolean isInvisible(int codePoint) {
        return Character.isSpaceChar(codePoint)
                || codePoint == EMOJI_JOINER
                || codePoint == 0x3164 || codePoint == 0xFFA0 || codePoint == 0x115F || codePoint == 0x1160
                || codePoint == 0x2800;
    }
}
