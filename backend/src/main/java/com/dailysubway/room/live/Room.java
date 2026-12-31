package com.dailysubway.room.live;

import com.dailysubway.room.ChatLine;
import com.dailysubway.room.live.ServerMessage.Chat;
import com.dailysubway.room.live.ServerMessage.ChatCleared;
import com.dailysubway.room.live.ServerMessage.Joined;
import com.dailysubway.room.live.ServerMessage.Left;
import com.dailysubway.room.live.ServerMessage.Moves;
import com.dailysubway.room.live.ServerMessage.Renamed;
import com.dailysubway.room.live.ServerMessage.SeatTaken;
import com.dailysubway.room.live.ServerMessage.Watching;
import com.dailysubway.room.live.ServerMessage.Welcome;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * 지하철 하나에 탄 승객들(ARCHITECTURE 4.1).
 *
 * <p>모든 메서드를 한 번에 하나씩 실행한다. 보낼 메시지도 그 안에서 줄 세우므로, 모든 승객이 같은 순서로 받는다. 타지 않았거나
 * 이미 자리를 넘겨준 연결의 요청은 버린다.
 */
final class Room {

    private static final int NAME_ATTEMPTS = 20;

    private final RoomProperties policy;
    private final Identities identities;
    /** 승객 ID 로 찾는다. 연결이 끊겨 기다리는 승객도 들어 있다 */
    private final Map<String, Rider> riders = new LinkedHashMap<>();
    private final Map<Connection, Rider> connected = new HashMap<>();
    private final Set<Rider> moved = new LinkedHashSet<>();

    Room(RoomProperties policy, Identities identities) {
        this.policy = policy;
        this.identities = identities;
    }

    /** @param resumeKey 끊기기 전에 받은 키. 처음 타면 {@code null} */
    synchronized void join(Connection connection, String resumeKey, Boarding who, Instant now) {
        Rider rider = findResumable(resumeKey, who);
        boolean isNew = rider == null;
        if (isNew) {
            leaveElsewhere(who);
            String name = who.name() == null ? newGuestName() : who.name();
            Passenger passenger = new Passenger(
                    identities.passengerId(), who.publicId(), name, identities.startX(), identities.startY(), 0, null, false);
            rider = new Rider(who.memberId(), passenger, identities.resumeKey());
            broadcast(new Joined(rider.passenger));
            riders.put(rider.id(), rider);
        } else if (rider.connection != null) {
            // 끊긴 줄 모르는 이전 연결이거나, 복제한 탭이다
            connected.remove(rider.connection);
            rider.connection.close(CloseReason.TAKEN_OVER);
        }
        rider.attach(connection, now);
        connected.put(connection, rider);
        List<Passenger> passengers = riders.values().stream().map(r -> r.passenger).toList();
        connection.send(new Welcome(rider.id(), rider.resumeKey, now, passengers));
    }

    synchronized void move(Connection connection, double x, double y, int angle) {
        Rider rider = connected.get(connection);
        if (rider != null) {
            rider.passenger = rider.passenger.movedTo(x, y, angle);
            moved.add(rider);
        }
    }

    synchronized void sit(Connection connection, int seat) {
        Rider rider = connected.get(connection);
        if (rider == null) {
            return;
        }
        boolean taken = riders.values().stream().anyMatch(r -> r != rider && Objects.equals(r.passenger.seat(), seat));
        if (taken) {
            connection.send(new SeatTaken(seat));
            return;
        }
        rider.passenger = rider.passenger.seatedAt(seat);
        moved.add(rider);
    }

    /** 창밖을 보기 시작했거나 그만 본다. 바뀐 때만 알린다. */
    synchronized void watch(Connection connection, boolean on) {
        Rider rider = connected.get(connection);
        if (rider != null && rider.passenger.watching() != on) {
            rider.passenger = rider.passenger.watching(on);
            broadcast(new Watching(rider.id(), on));
        }
    }

    synchronized void leave(Connection connection) {
        Rider rider = connected.remove(connection);
        if (rider != null) {
            remove(rider);
        }
    }

    /** 방에서 빼고 연결을 끊는다. */
    synchronized void expel(Connection connection, CloseReason reason) {
        leave(connection);
        connection.close(reason);
    }

    /** 회원을 내린다. 연결이 끊겨 기다리던 자리도 비운다. */
    synchronized void expelMember(long memberId, CloseReason reason) {
        ridersOf(memberId).forEach(rider -> {
            if (rider.connection != null) {
                connected.remove(rider.connection);
                rider.connection.close(reason);
            }
            remove(rider);
        });
    }

    /** 타고 있는 회원이 이름을 정하거나 바꿨다. */
    synchronized void rename(long memberId, String publicId, String name) {
        ridersOf(memberId).forEach(rider -> {
            rider.passenger = rider.passenger.renamed(publicId, name);
            broadcast(new Renamed(rider.id(), publicId, name));
        });
    }

    synchronized boolean isAboard(long memberId) {
        return !ridersOf(memberId).isEmpty();
    }

    /** 회원이 보낸 채팅을 모두에게 전한다. */
    synchronized void say(long memberId, ChatLine chat) {
        String speaker = ridersOf(memberId).stream().map(Rider::id).findFirst().orElse(null);
        broadcast(Chat.of(chat, speaker));
    }

    synchronized void clearChat() {
        broadcast(new ChatCleared());
    }

    /** 연결이 끊겼다. 다시 올 수 있으므로 잠시 남겨 둔다(PRD P-10). */
    synchronized void disconnect(Connection connection, Instant now) {
        Rider rider = connected.remove(connection);
        if (rider != null) {
            rider.detach(now);
        }
    }

    /** 연결이 살아 있다는 소식을 들었다. */
    synchronized void heard(Connection connection, Instant now) {
        Rider rider = connected.get(connection);
        if (rider != null) {
            rider.heardAt = now;
        }
    }

    /** 짧은 주기로 부른다. 떠난 승객을 정리하고 그동안의 움직임을 알린다. */
    synchronized void tick(Instant now) {
        for (Rider rider : List.copyOf(riders.values())) {
            if (rider.connection != null) {
                checkAlive(rider, now);
            } else if (!now.isBefore(rider.disconnectedAt.plus(policy.resumeWindow()))) {
                remove(rider);
            }
        }
        if (!moved.isEmpty()) {
            broadcast(new Moves(moved.stream().map(r -> Moves.Item.of(r.passenger)).toList()));
            moved.clear();
        }
    }

    private void checkAlive(Rider rider, Instant now) {
        if (!now.isBefore(rider.heardAt.plus(policy.silenceLimit()))) {
            rider.connection.close(CloseReason.SILENT);
            connected.remove(rider.connection);
            rider.detach(now);
        } else if (!now.isBefore(rider.pingedAt.plus(policy.pingInterval()))) {
            rider.pingedAt = now;
            rider.connection.ping();
        }
    }

    private void remove(Rider rider) {
        riders.remove(rider.id());
        moved.remove(rider);
        broadcast(new Left(rider.id()));
    }

    private void broadcast(ServerMessage message) {
        new ArrayList<>(connected.keySet()).forEach(connection -> connection.send(message));
    }

    /** 그사이 로그인하거나 로그아웃했으면 다른 사람이다. 키가 맞아도 잇지 않는다. */
    private Rider findResumable(String resumeKey, Boarding who) {
        return riders.values().stream()
                .filter(r -> r.resumeKey.equals(resumeKey) && Objects.equals(r.memberId, who.memberId()))
                .findFirst()
                .orElse(null);
    }

    /** 회원 한 명은 한 곳에서만 탄다. 먼저 탄 쪽을 내린다. */
    private void leaveElsewhere(Boarding who) {
        if (who.memberId() == null) {
            return;
        }
        expelMember(who.memberId(), CloseReason.TAKEN_OVER);
    }

    private List<Rider> ridersOf(long memberId) {
        return riders.values().stream().filter(r -> Objects.equals(r.memberId, memberId)).toList();
    }

    /** 되도록 겹치지 않게 고른다. 방이 거의 다 차서 고르지 못하면 겹치게 둔다. */
    private String newGuestName() {
        String name = identities.guestName();
        for (int i = 0; i < NAME_ATTEMPTS && isNameUsed(name); i++) {
            name = identities.guestName();
        }
        return name;
    }

    private boolean isNameUsed(String name) {
        return riders.values().stream().anyMatch(r -> r.passenger.name().equals(name));
    }

    /** 승객과 그 연결. 연결이 없으면 돌아오기를 기다리는 중이다. */
    private static final class Rider {

        /** 로그인하지 않았으면 {@code null} */
        private final Long memberId;
        private final String resumeKey;
        private Passenger passenger;
        private Connection connection;
        private Instant disconnectedAt;
        private Instant heardAt;
        private Instant pingedAt;

        Rider(Long memberId, Passenger passenger, String resumeKey) {
            this.memberId = memberId;
            this.passenger = passenger;
            this.resumeKey = resumeKey;
        }

        String id() {
            return passenger.passengerId();
        }

        void attach(Connection connection, Instant now) {
            this.connection = connection;
            heardAt = now;
            pingedAt = now;
        }

        void detach(Instant now) {
            connection = null;
            disconnectedAt = now;
        }
    }
}
