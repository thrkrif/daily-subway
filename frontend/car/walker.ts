import type { Figure } from "./figure";
import { clampToFloor, onFloor, pathTo, slide, type Spot } from "./floor";
import { seats } from "./layout";
import type { Look } from "./look";

const WALK_SPEED = 2.7;
/** 1m 걸을 때 걸음이 나아가는 정도(라디안) */
const STRIDE = 6.4;
/** 자리에 앉기 전에 서는 곳. 한가운데에서 잰 거리 */
const SEAT_FRONT = 1.14;

/** 걷고 앉는 승객 한 명 */
export type Walker = {
  readonly figure: Figure;
  /** 앉은 자리 번호. 자리로 걸어가는 동안은 아직 null 이다 */
  readonly seat: number | null;
  /** 걸어가는 곳 */
  readonly goal: Spot | null;
  walkTo(spot: Spot): void;
  sitAt(seat: number): void;
  stand(): void;
  /** 누르고 있는 방향. null 이면 멈춘다 */
  steer(direction: Spot | null): void;
  update(dt: number): void;
};

export type WalkerStart = { id: string; look: Look; x: number; z: number; facing: number; seat: number | null; speed?: number };

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createWalker({ id, look, x, z, facing, seat: startSeat, speed = WALK_SPEED }: WalkerStart): Walker {
  const figure: Figure = { id, look, x, z, facing, seated: startSeat === null ? 0 : 1, walking: 0, stride: 0 };
  let seat = startSeat;
  let wantedSeat: number | null = null;
  let path: Spot[] = [];
  let direction: Spot | null = null;

  function go(spot: Spot, thenSit: number | null) {
    const to = clampToFloor(spot);
    path = pathTo(clampToFloor(figure), to);
    wantedSeat = thenSit;
    seat = null;
  }

  /** 옮긴 자리로 가면서 그쪽을 본다. 실제로 간 거리를 돌려준다 */
  function moveTo(next: Spot, dt: number) {
    const dx = next.x - figure.x, dz = next.z - figure.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 1e-5) figure.facing += turnBetween(figure.facing, Math.atan2(dx, dz)) * ease(14, dt);
    figure.x = next.x;
    figure.z = next.z;
    figure.stride += distance * STRIDE;
    return distance;
  }

  /** 의자에서 막 일어나 아직 바닥 밖이면 통로로 나온다 */
  function stepOffSeat(reach: number, dt: number) {
    const floor = clampToFloor(figure);
    const rest = floor.z - figure.z;
    return moveTo({ x: figure.x, z: figure.z + Math.sign(rest) * Math.min(reach, Math.abs(rest)) }, dt);
  }

  function followPath(reach: number, dt: number) {
    let walked = 0;
    while (path.length && walked < reach) {
      const dx = path[0].x - figure.x, dz = path[0].z - figure.z;
      const rest = Math.hypot(dx, dz);
      const share = Math.min(1, (reach - walked) / (rest || 1));
      walked += moveTo({ x: figure.x + dx * share, z: figure.z + dz * share }, dt);
      if (share < 1) break;
      path.shift();
    }
    if (!path.length && wantedSeat !== null) {
      seat = wantedSeat;
      wantedSeat = null;
    }
    return walked;
  }

  function walk(reach: number, dt: number) {
    if (!onFloor(figure)) return stepOffSeat(reach, dt);
    if (!direction) return followPath(reach, dt);
    const length = Math.hypot(direction.x, direction.z);
    return moveTo(slide(figure, (direction.x / length) * reach, (direction.z / length) * reach), dt);
  }

  function settleOnSeat(index: number, dt: number) {
    const { x: seatX, z: seatZ, side } = seats[index];
    const t = ease(9, dt);
    figure.x += (seatX - figure.x) * t;
    figure.z += (seatZ - figure.z) * t;
    figure.facing += turnBetween(figure.facing, side < 0 ? 0 : Math.PI) * t;
  }

  return {
    figure,
    get seat() {
      return seat;
    },
    get goal() {
      return wantedSeat === null ? (path.at(-1) ?? null) : null;
    },
    walkTo: (spot) => go(spot, null),
    sitAt: (index) => go({ x: seats[index].x, z: seats[index].side * SEAT_FRONT }, index),
    stand() {
      seat = null;
      wantedSeat = null;
      path = [];
    },
    steer(next) {
      direction = next && (next.x || next.z) ? next : null;
      if (direction) this.stand();
    },
    update(dt) {
      let walked = 0;
      if (seat === null) walked = walk(speed * dt, dt);
      else settleOnSeat(seat, dt);
      figure.walking += ((walked > 1e-5 ? 1 : 0) - figure.walking) * ease(12, dt);
      figure.seated += ((seat === null ? 0 : 1) - figure.seated) * ease(9, dt);
    },
  };
}
