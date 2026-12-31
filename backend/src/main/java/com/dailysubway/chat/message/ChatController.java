package com.dailysubway.chat.message;

import com.dailysubway.member.Members;
import com.dailysubway.room.ChatLine;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 채팅(API 4장). */
@RestController
@RequestMapping("/api/v1/rooms/{room}/messages")
class ChatController {

    private final ChatService chat;

    ChatController(ChatService chat) {
        this.chat = chat;
    }

    @GetMapping
    ChatService.Page read(
            @PathVariable String room,
            @RequestParam(defaultValue = "" + Long.MAX_VALUE) long before,
            @RequestParam(defaultValue = "50") int size) {
        return chat.read(room, before, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ChatLine send(Principal principal, @PathVariable String room, @RequestBody ChatRequest request) {
        return chat.send(Members.idOf(principal), room, request.content());
    }

    record ChatRequest(String content) {}
}
