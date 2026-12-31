package com.dailysubway.room.live;

import com.dailysubway.member.MemberLeft;
import com.dailysubway.member.MemberRenamed;
import com.dailysubway.room.ChatLine;
import com.dailysubway.room.Rooms;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/** 달리고 있는 방 모두. */
@Component
class LiveRooms implements Rooms {

    private final Map<String, Room> rooms;

    LiveRooms(RoomProperties policy) {
        Identities identities = new Identities(new SecureRandom());
        this.rooms = policy.names().stream()
                .collect(Collectors.toUnmodifiableMap(Function.identity(), name -> new Room(policy, identities)));
    }

    Optional<Room> find(String name) {
        return Optional.ofNullable(name).map(rooms::get);
    }

    void tick(Instant now) {
        rooms.values().forEach(room -> room.tick(now));
    }

    @Override
    public boolean exists(String room) {
        return rooms.containsKey(room);
    }

    @Override
    public boolean isAboard(String room, long memberId) {
        return rooms.get(room).isAboard(memberId);
    }

    @Override
    public void say(String room, long memberId, ChatLine chat) {
        rooms.get(room).say(memberId, chat);
    }

    @Override
    public void clearChat() {
        rooms.values().forEach(Room::clearChat);
    }

    @TransactionalEventListener
    void on(MemberLeft event) {
        rooms.values().forEach(room -> room.expelMember(event.memberId(), CloseReason.SIGNED_OUT));
    }

    @TransactionalEventListener
    void on(MemberRenamed event) {
        rooms.values().forEach(room -> room.rename(event.memberId(), event.publicId().toString(), event.name()));
    }
}
