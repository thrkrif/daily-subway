package com.dailysubway.moderation.block;

import com.dailysubway.member.Members;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 차단 목록(API 4장). */
@RestController
@RequestMapping("/api/v1/me/blocks")
class BlockController {

    private final Blocks blocks;

    BlockController(Blocks blocks) {
        this.blocks = blocks;
    }

    @GetMapping
    BlockList list(Principal principal) {
        return new BlockList(blocks.list(Members.idOf(principal)).stream()
                .map(member -> new Blocked(member.publicId(), member.name()))
                .toList());
    }

    @PutMapping("/{publicId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void block(Principal principal, @PathVariable UUID publicId) {
        blocks.block(Members.idOf(principal), publicId);
    }

    @DeleteMapping("/{publicId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unblock(Principal principal, @PathVariable UUID publicId) {
        blocks.unblock(Members.idOf(principal), publicId);
    }

    record BlockList(List<Blocked> items) {}

    record Blocked(UUID publicId, String name) {}
}
