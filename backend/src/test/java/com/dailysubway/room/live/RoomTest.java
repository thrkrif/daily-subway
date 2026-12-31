package com.dailysubway.room.live;

import static org.assertj.core.api.Assertions.assertThat;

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
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.Random;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class RoomTest {

    private static final Instant START = Instant.parse("2027-01-01T00:00:00Z");

    private final RoomProperties policy = new RoomProperties(
            List.of("line2"), Duration.ofSeconds(10), Duration.ofMillis(200),
            Duration.ofSeconds(15), Duration.ofSeconds(40), Duration.ofSeconds(10), 20);
    private final Room room = new Room(policy, new Identities(new Random(1)));
    private final FakeConnection a = new FakeConnection();
    private final FakeConnection b = new FakeConnection();

    private Instant now = START;

    private Welcome join(FakeConnection connection) {
        room.join(connection, null, Boarding.GUEST, now);
        return connection.welcome();
    }

    private void pass(Duration time) {
        now = now.plus(time);
        room.tick(now);
    }

    private void pong(FakeConnection... connections) {
        for (FakeConnection connection : connections) {
            room.heard(connection, now);
        }
    }

    @Test
    @DisplayName("타면 나와 먼저 탄 승객, 서버 시각을 받고, 먼저 탄 승객은 새 승객을 받는다")
    void join() {
        Welcome first = join(a);
        Welcome second = join(b);

        assertThat(first.passengers()).extracting(Passenger::passengerId).containsExactly(first.passengerId());
        assertThat(second.serverTime()).isEqualTo(now);
        assertThat(second.passengers()).extracting(Passenger::passengerId)
                .containsExactly(first.passengerId(), second.passengerId());
        assertThat(a.received()).containsExactly(new Joined(second.passengers().getLast()));
    }

    @Test
    @DisplayName("비회원에게는 겹치지 않는 '승객 1234' 꼴의 이름이 붙고 공개 ID 는 없다")
    void guestName() {
        for (int i = 0; i < 200; i++) {
            room.join(new FakeConnection(), null, Boarding.GUEST, now);
        }

        List<Passenger> passengers = join(a).passengers();

        assertThat(passengers).extracting(Passenger::name).doesNotHaveDuplicates().allMatch(n -> n.matches("승객 \\d{4}"));
        assertThat(passengers).extracting(Passenger::publicId).containsOnlyNulls();
    }

    @Test
    @DisplayName("움직임은 모아서 한 번에 알리고, 바뀐 것이 없으면 보내지 않는다")
    void moves() {
        String mover = join(a).passengerId();
        join(b);
        a.received();
        room.move(a, 20, 9, 90);
        room.move(a, 21, 9.5, 90);
        assertThat(b.received()).isEmpty();

        room.tick(now);

        Moves expected = new Moves(List.of(new Moves.Item(mover, 21, 9.5, 90, null)));
        assertThat(a.received()).containsExactly(expected);
        assertThat(b.received()).containsExactly(expected);
        room.tick(now);
        assertThat(b.received()).isEmpty();
    }

    @Test
    @DisplayName("한 자리에 둘이 앉으려 하면 먼저 온 쪽만 앉는다")
    void seatTaken() {
        String first = join(a).passengerId();
        join(b);
        a.received();

        room.sit(a, 12);
        room.sit(b, 12);
        assertThat(b.received()).containsExactly(new SeatTaken(12));
        room.tick(now);

        Moves moves = (Moves) b.received().getFirst();
        assertThat(moves.items()).singleElement()
                .satisfies(item -> assertThat(item.passengerId()).isEqualTo(first))
                .satisfies(item -> assertThat(item.seat()).isEqualTo(12));
    }

    @Test
    @DisplayName("창밖을 보기 시작하고 그만 볼 때만 모두에게 알리고, 나중에 탄 승객도 안다")
    void watching() {
        String watcher = join(a).passengerId();
        room.watch(a, false);
        room.watch(a, true);
        room.watch(a, true);
        assertThat(a.received()).containsExactly(new Watching(watcher, true));

        // 걷던 중에 보기 시작하면 도착할 때까지 움직임이 이어진다
        room.move(a, 20, 9, 90);
        assertThat(join(b).passengers()).extracting(Passenger::watching).containsExactly(true, false);

        room.watch(a, false);
        assertThat(b.received()).containsExactly(new Watching(watcher, false));
    }

    @Test
    @DisplayName("처음 타면 앞 칸 통로의 조금씩 다른 자리에 선다")
    void startSpot() {
        Passenger first = join(a).passengers().getFirst();
        Passenger second = join(b).passengers().getLast();

        assertThat(List.of(first, second)).allSatisfy(passenger -> {
            assertThat(passenger.x()).isBetween(9.0, 17.0);
            assertThat(passenger.y()).isBetween(8.2, 9.8);
        });
        assertThat(first.x()).isNotEqualTo(second.x());
    }

    @Test
    @DisplayName("일어나거나 내리면 그 자리에 다른 승객이 앉을 수 있다")
    void seatFreed() {
        join(a);
        join(b);
        room.sit(a, 12);
        room.move(a, 13, 9, 0);
        room.sit(b, 12);
        room.tick(now);
        assertThat(b.received()).noneMatch(SeatTaken.class::isInstance);

        room.leave(b);
        room.sit(a, 12);
        assertThat(a.received()).noneMatch(SeatTaken.class::isInstance);
    }

    @Test
    @DisplayName("내리면 바로 사라지고, 같은 키로도 이어지지 않는다")
    void leave() {
        Welcome left = join(a);
        join(b);

        room.leave(a);

        assertThat(b.received()).containsExactly(new Left(left.passengerId()));
        room.join(a, left.resumeKey(), Boarding.GUEST, now);
        a.received();
        assertThat(b.received()).singleElement().isInstanceOf(Joined.class);
    }

    @Test
    @DisplayName("끊겨도 10초 안에 같은 키로 돌아오면 자리까지 그대로 이어지고, 남들은 모른다")
    void resume() {
        Welcome before = join(a);
        join(b);
        room.sit(a, 12);
        room.tick(now);
        b.received();

        room.disconnect(a, now);
        pass(Duration.ofMillis(9_900));
        FakeConnection again = new FakeConnection();
        room.join(again, before.resumeKey(), Boarding.GUEST, now);
        pass(Duration.ofSeconds(5));

        Welcome after = again.welcome();
        assertThat(after.passengerId()).isEqualTo(before.passengerId());
        assertThat(after.passengers().getFirst().seat()).isEqualTo(12);
        assertThat(b.received()).isEmpty();
    }

    @Test
    @DisplayName("끊기고 10초가 지나면 사라지고, 그 키로 오면 새 승객이 된다")
    void expire() {
        Welcome before = join(a);
        join(b);
        room.disconnect(a, now);

        pass(Duration.ofSeconds(10));

        assertThat(b.received()).containsExactly(new Left(before.passengerId()));
        a.received();
        room.join(a, before.resumeKey(), Boarding.GUEST, now);
        assertThat(a.welcome().passengerId()).isNotEqualTo(before.passengerId());
    }

    @Test
    @DisplayName("아직 붙어 있는 승객의 키로 다시 오면 나중 연결이 이어받고, 먼저 연결의 뒷일은 무시한다")
    void takeOver() {
        Welcome before = join(a);
        room.join(b, before.resumeKey(), Boarding.GUEST, now);

        assertThat(a.closed).isEqualTo(CloseReason.TAKEN_OVER);
        assertThat(b.welcome().passengerId()).isEqualTo(before.passengerId());

        room.move(a, 50, 9, 0);
        room.disconnect(a, now);
        pass(Duration.ofSeconds(11));
        assertThat(b.received()).isEmpty();
    }

    @Test
    @DisplayName("조용한 연결에는 살아 있는지 묻고, 답이 없으면 끊긴 것으로 본다")
    void silence() {
        Welcome quiet = join(a);
        join(b);
        a.received();
        pass(Duration.ofSeconds(15));
        assertThat(a.pings).isEqualTo(1);
        pong(b);

        pass(Duration.ofSeconds(25));
        assertThat(a.closed).isEqualTo(CloseReason.SILENT);
        assertThat(b.closed).isNull();
        pong(b);
        pass(Duration.ofSeconds(10));

        assertThat(b.received()).containsExactly(new Left(quiet.passengerId()));
    }

    @Test
    @DisplayName("이름을 정한 회원은 그 이름과 공개 ID 로 타고, 정하지 않았으면 비회원처럼 탄다")
    void members() {
        room.join(a, null, new Boarding(1L, "public-1", "졸린 너구리"), now);
        room.join(b, null, new Boarding(2L, null, null), now);

        List<Passenger> passengers = b.welcome().passengers();
        assertThat(passengers.getFirst().name()).isEqualTo("졸린 너구리");
        assertThat(passengers.getFirst().publicId()).isEqualTo("public-1");
        assertThat(passengers.getLast().name()).startsWith("승객 ");
        assertThat(passengers.getLast().publicId()).isNull();
    }

    @Test
    @DisplayName("같은 회원이 다른 곳에서 타면 먼저 탄 쪽이 내린다")
    void oneRidePerMember() {
        Boarding who = new Boarding(1L, "public-1", "졸린 너구리");
        room.join(a, null, who, now);
        String first = a.welcome().passengerId();
        join(b);
        FakeConnection again = new FakeConnection();

        room.join(again, null, who, now);

        assertThat(a.closed).isEqualTo(CloseReason.TAKEN_OVER);
        assertThat(b.received()).satisfiesExactly(
                left -> assertThat(left).isEqualTo(new Left(first)),
                joined -> assertThat(joined).isInstanceOf(Joined.class));
        assertThat(again.welcome().passengers()).hasSize(2);
    }

    @Test
    @DisplayName("키가 맞아도 로그인한 사람이 다르면 이어지지 않는다")
    void resumeNeedsSamePerson() {
        room.join(a, null, new Boarding(1L, "public-1", "졸린 너구리"), now);
        Welcome before = a.welcome();
        room.disconnect(a, now);

        room.join(b, before.resumeKey(), Boarding.GUEST, now);

        assertThat(b.welcome().passengerId()).isNotEqualTo(before.passengerId());
        assertThat(a.closed).isNull();
    }

    @Test
    @DisplayName("타고 있는 회원이 이름을 바꾸면 모두에게 알리고, 끊겨 있던 동안의 것도 돌아오면 바뀌어 있다")
    void rename() {
        Boarding who = new Boarding(1L, null, null);
        room.join(a, null, who, now);
        Welcome before = a.welcome();
        join(b);

        room.rename(1L, "public-1", "졸린 너구리");
        Renamed renamed = new Renamed(before.passengerId(), "public-1", "졸린 너구리");
        assertThat(a.received()).contains(renamed);
        assertThat(b.received()).containsExactly(renamed);

        room.disconnect(a, now);
        room.rename(1L, "public-1", "깬 너구리");
        room.join(a, before.resumeKey(), who, now);
        assertThat(a.welcome().passengers().getFirst().name()).isEqualTo("깬 너구리");
    }

    @Test
    @DisplayName("채팅은 보낸 사람까지 모두가 받고, 끊긴 동안에도 타고 있는 것으로 본다")
    void say() {
        room.join(a, null, new Boarding(1L, "public-1", "졸린 너구리"), now);
        String speaker = a.welcome().passengerId();
        join(b);
        a.received();
        assertThat(room.isAboard(1L)).isTrue();
        assertThat(room.isAboard(2L)).isFalse();

        ChatLine line = new ChatLine(7, UUID.randomUUID(), "졸린 너구리", "안녕", now);
        room.say(1L, line);
        assertThat(a.received()).containsExactly(Chat.of(line, speaker));
        assertThat(b.received()).containsExactly(Chat.of(line, speaker));

        room.clearChat();
        assertThat(b.received()).containsExactly(new ChatCleared());

        room.disconnect(a, now);
        assertThat(room.isAboard(1L)).isTrue();
        pass(Duration.ofSeconds(10));
        assertThat(room.isAboard(1L)).isFalse();
    }

    @Test
    @DisplayName("로그아웃하면 까닭을 알리고 바로 내린다")
    void expel() {
        String leaving = join(a).passengerId();
        join(b);

        room.expel(a, CloseReason.SIGNED_OUT);

        assertThat(a.closed).isEqualTo(CloseReason.SIGNED_OUT);
        assertThat(b.received()).containsExactly(new Left(leaving));
    }
}
