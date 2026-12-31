import type { Figure } from "./figure";
import type { Spot } from "./floor";
import { createFollower, type Follower } from "./follower";
import { carNumberAt, HALF_LENGTH, seatAt, seats, toWorldX, toWorldZ } from "./layout";
import { lookOf, MY_LOOK } from "./look";
import { placeNpcs, type Npc } from "./npc";
import { createWalker, type Walker } from "./walker";

const NPC_SPEED = 1.5;

/** 서버가 알려 준 승객 한 명의 자리 */
export type Rider = Spot & { readonly id: string; readonly facing: number; readonly seat: number | null };

/** 객차에 탄 모두의 움직임. 그림은 그리지 않는다 */
export type Cabin = {
  /** 보이는 승객. 첫 승객이 나다. 타거나 내리거나 숨긴 사람이 있을 때만 새 배열로 바뀐다 */
  readonly figures: readonly [Figure, ...Figure[]];
  /** 내가 앉은 자리 */
  readonly seat: number | null;
  /** 내가 걸어가는 곳 */
  readonly goal: Spot | null;
  setNpcCount(count: number): void;
  /** 서버가 정해 준 번호와 자리로 바꾼다. 번호가 내 모습을 정한다(API 5.2) */
  enter(me: Rider): void;
  /** 함께 탄 승객 모두. 이미 보이던 승객은 있던 자리에서 이어 걷는다 */
  setRiders(riders: readonly Rider[]): void;
  /** 처음 보는 승객이면 태우고, 있으면 그 자리로 걷게 한다 */
  placeRider(rider: Rider): void;
  removeRider(id: string): void;
  /** 이 승객들은 `figures` 에서 뺀다. 앉은 자리는 그대로 차지한다 */
  hideRiders(ids: ReadonlySet<string>): void;
  /** 다른 승객이 먼저 앉아 서버가 거절했다 */
  refuseSeat(seat: number): void;
  sitAt(seat: number): void;
  /** 앉아 있으면 일어나고, 서 있으면 가장 가까운 빈자리에 앉는다 */
  toggleSeat(): void;
  /** 화면에서 누른 곳. 같은 점이라도 의자 높이와 바닥 높이에서 가리키는 자리가 다르다 */
  tap(at: { seat: Spot; floor: Spot }): void;
  steer(direction: Spot | null): void;
  update(dt: number): void;
};

export type CabinOptions = {
  npcCount: number;
  onSeatChange?: (seat: number | null) => void;
  /** 다른 승객이 앉아 있어 앉지 못했을 때 */
  onSeatTaken?: () => void;
  /** 다른 칸으로 건너갔을 때. 연결 통로에 있는 동안은 부르지 않는다 */
  onCarChange?: (carNumber: number) => void;
  random?: () => number;
};

type NpcWalker = { walker: Walker; roams: boolean; wait: number };

export function createCabin({ npcCount, onSeatChange, onSeatTaken, onCarChange, random = Math.random }: CabinOptions): Cabin {
  // 시안에서 처음 서는 자리
  let me = createWalker({ id: "me", look: MY_LOOK, x: toWorldX(13), z: toWorldZ(9), facing: 0.5, seat: null });
  let npcs: NpcWalker[] = [];
  let riders: Follower[] = [];
  let hidden: ReadonlySet<string> = new Set();
  let figures: readonly [Figure, ...Figure[]] = [me.figure];
  let reportedSeat: number | null = null;
  let reportedCar = carNumberAt(me.figure.x);

  const board = (npc: Npc, i: number): NpcWalker => ({
    walker: createWalker({ ...npc, look: lookOf(npc.id), speed: NPC_SPEED }),
    roams: npc.seat === null && i % 2 === 0,
    wait: random() * 5,
  });
  const list = () => (figures = [me.figure, ...riders.map(({ figure }) => figure).filter(({ id }) => !hidden.has(id)), ...npcs.map(({ walker }) => walker.figure)]);
  const isTaken = (seat: number) => riders.some((rider) => rider.seat === seat);

  function setNpcCount(count: number) {
    npcs = placeNpcs(count).filter(({ seat }) => seat === null || (seat !== me.seat && !isTaken(seat))).map(board);
    list();
  }

  /** NPC 는 자리를 차지하지 않는다. 승객이 앉으면 비켜 준다(PRD 4장 규칙) */
  function clearSeats() {
    const staying = npcs.filter(({ walker: { seat } }) => seat === null || (seat !== me.seat && !isTaken(seat)));
    if (staying.length === npcs.length) return;
    npcs = staying;
    list();
  }

  function sitAt(seat: number) {
    if (isTaken(seat)) onSeatTaken?.();
    else me.sitAt(seat);
  }

  function placeRider(rider: Rider) {
    const known = riders.find(({ figure }) => figure.id === rider.id);
    if (known) return known.goTo(rider);
    riders = [...riders, createFollower(rider)];
    list();
  }

  function nearestSeat() {
    const taken = new Set([...npcs.map(({ walker }) => walker.seat), ...riders.map(({ seat }) => seat)]);
    const { x, z } = me.figure;
    const byDistance = seats
      .map((seat, index) => ({ index, distance: Math.hypot(seat.x - x, seat.z - z) }))
      .sort((a, b) => a.distance - b.distance);
    return (byDistance.find(({ index }) => !taken.has(index)) ?? byDistance[0]).index;
  }

  function roam(npc: NpcWalker, dt: number) {
    if (npc.walker.goal || (npc.wait -= dt) > 0) return;
    npc.wait = 1.5 + random() * 5;
    npc.walker.walkTo({ x: npc.walker.figure.x + (random() - 0.5) * 9, z: (random() - 0.5) * 2.2 });
  }

  setNpcCount(npcCount);
  return {
    get figures() {
      return figures;
    },
    get seat() {
      return me.seat;
    },
    get goal() {
      return me.goal;
    },
    setNpcCount,
    enter({ id, x, z, facing, seat }) {
      me = createWalker({ id, look: lookOf(id), x, z, facing, seat });
      list();
    },
    setRiders(next) {
      riders = next.map((rider) => {
        const known = riders.find(({ figure }) => figure.id === rider.id);
        known?.goTo(rider);
        return known ?? createFollower(rider);
      });
      list();
    },
    placeRider,
    removeRider(id) {
      riders = riders.filter(({ figure }) => figure.id !== id);
      list();
    },
    hideRiders(ids) {
      hidden = ids;
      list();
    },
    refuseSeat(seat) {
      if (me.seat !== seat) return;
      me.stand();
      onSeatTaken?.();
    },
    sitAt,
    toggleSeat() {
      if (me.seat === null) me.sitAt(nearestSeat());
      else me.stand();
    },
    tap({ seat, floor }) {
      const index = seatAt(seat.x, seat.z);
      if (index !== null) {
        if (index !== me.seat) sitAt(index);
      } else if (Math.abs(floor.z) < 5 && Math.abs(floor.x) < HALF_LENGTH + 2) {
        me.walkTo(floor);
      }
    },
    steer: (direction) => me.steer(direction),
    update(dt) {
      me.update(dt);
      for (const rider of riders) rider.update(dt);
      clearSeats();
      for (const npc of npcs) {
        if (npc.roams) roam(npc, dt);
        npc.walker.update(dt);
      }
      if (me.seat !== reportedSeat) {
        reportedSeat = me.seat;
        onSeatChange?.(reportedSeat);
      }
      const car = carNumberAt(me.figure.x);
      if (car !== null && car !== reportedCar) {
        reportedCar = car;
        onCarChange?.(car);
      }
    },
  };
}
