package com.dailysubway.member.account;

import com.dailysubway.member.MemberProfile;
import com.dailysubway.member.Members;
import jakarta.servlet.http.HttpSession;
import java.security.Principal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 내 정보(API 3장). */
@RestController
@RequestMapping("/api/v1/me")
class MeController {

    private final MemberDirectory members;

    MeController(MemberDirectory members) {
        this.members = members;
    }

    /** 로그인하지 않았어도 부른다. 화면은 이 응답으로 로그인했는지 안다. */
    @GetMapping
    MeResponse me(Principal principal) {
        return new MeResponse(Optional.ofNullable(Members.idOf(principal)).flatMap(members::find).map(Me::of).orElse(null));
    }

    @PutMapping("/name")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rename(Principal principal, @RequestBody NameRequest request) {
        members.rename(Members.idOf(principal), request.name());
    }

    /** 모든 기기의 세션은 {@link com.dailysubway.member.MemberLeft} 를 받은 쪽이 지운다. 여기서는 이 브라우저의 쿠키를 지운다. */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void leave(Principal principal, HttpSession session) {
        members.leave(Members.idOf(principal));
        session.invalidate();
    }

    record MeResponse(Me member) {}

    record Me(UUID publicId, String name, Instant chatSuspendedUntil) {

        static Me of(MemberProfile profile) {
            return new Me(profile.publicId(), profile.name(), profile.chatSuspendedUntil());
        }
    }

    record NameRequest(String name) {}
}
