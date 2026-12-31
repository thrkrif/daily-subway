import type { Figure } from "./figure";
import type { Spot } from "./floor";
import { carNumberAt, HALF_LENGTH, seatAt, seats, toWorldX, toWorldZ } from "./layout";
import { lookOf, MY_LOOK } from "./look";
import { placeNpcs, type Npc } from "./npc";
import { createWalker, type Walker } from "./walker";

const NPC_SPEED = 1.5;

/** 객차에 탄 모두의 움직임. 그림은 그리지 않는다 */
export type Cabin = {
  /** 첫 승객이 나다. 타거나 내린 사람이 있을 때만 새 배열로 바뀐다 */
  readonly figures: readonly [Figure, ...Figure[]];
  /** 내가 앉은 자리 */
  readonly seat: number | null;
  /** 내가 걸어가는 곳 */
  readonly goal: Spot | null;
  setNpcCount(count: number): void;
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
  /** 다른 칸으로 건너갔을 때. 연결 통로에 있는 동안은 부르지 않는다 */
  onCarChange?: (carNumber: number) => void;
  random?: () => number;
};

type NpcWalker = { walker: Walker; roams: boolean; wait: number };

export function createCabin({ npcCount, onSeatChange, onCarChange, random = Math.random }: CabinOptions): Cabin {
  // 시안에서 처음 서는 자리
  const me = createWalker({ id: "me", look: MY_LOOK, x: toWorldX(13), z: toWorldZ(9), facing: 0.5, seat: null });
  let npcs: NpcWalker[] = [];
  let figures: readonly [Figure, ...Figure[]] = [me.figure];
  let reportedSeat: number | null = null;
  let reportedCar = carNumberAt(me.figure.x);

  const board = (npc: Npc, i: number): NpcWalker => ({
    walker: createWalker({ ...npc, look: lookOf(npc.id), speed: NPC_SPEED }),
    roams: npc.seat === null && i % 2 === 0,
    wait: random() * 5,
  });
  const list = () => (figures = [me.figure, ...npcs.map(({ walker }) => walker.figure)]);

  function setNpcCount(count: number) {
    npcs = placeNpcs(count).filter(({ seat }) => seat === null || seat !== me.seat).map(board);
    list();
  }

  /** NPC 는 자리를 차지하지 않는다. 승객이 앉으면 비켜 준다(PRD 4장 규칙) */
  function clearSeat(seat: number) {
    if (!npcs.some(({ walker }) => walker.seat === seat)) return;
    npcs = npcs.filter(({ walker }) => walker.seat !== seat);
    list();
  }

  function nearestSeat() {
    const taken = new Set(npcs.map(({ walker }) => walker.seat));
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
    sitAt: me.sitAt,
    toggleSeat() {
      if (me.seat === null) me.sitAt(nearestSeat());
      else me.stand();
    },
    tap({ seat, floor }) {
      const index = seatAt(seat.x, seat.z);
      if (index !== null) {
        if (index !== me.seat) me.sitAt(index);
      } else if (Math.abs(floor.z) < 5 && Math.abs(floor.x) < HALF_LENGTH + 2) {
        me.walkTo(floor);
      }
    },
    steer: (direction) => me.steer(direction),
    update(dt) {
      me.update(dt);
      if (me.seat !== null) clearSeat(me.seat);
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
