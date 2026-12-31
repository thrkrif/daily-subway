import type { Rider } from "./cabin";
import type { Figure } from "./figure";
import { seats } from "./layout";
import { lookOf } from "./look";

/** 받은 자리까지 가는 시간(초). 서버가 보내는 주기(ARCHITECTURE 4.1)보다 조금 길어야 걸음이 끊기지 않는다 */
const GLIDE_SECONDS = 0.26;
/** 이보다 멀면 걷지 않고 바로 옮긴다. 오래 끊겼다가 이어진 경우다 */
const JUMP = 5;
/** 1m 걸을 때 걸음이 나아가는 정도(라디안) */
const STRIDE = 6.4;

/** 다른 기기에서 걷는 승객. 띄엄띄엄 받은 자리 사이를 이어 그린다 */
export type Follower = {
  readonly figure: Figure;
  readonly seat: number | null;
  goTo(rider: Rider): void;
  update(dt: number): void;
};

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** 앉은 승객은 자리의 좌표에 그린다(API 5.2) */
function poseOf({ x, z, facing, seat }: Rider) {
  if (seat === null) return { x, z, facing };
  const { x: seatX, z: seatZ, side } = seats[seat];
  return { x: seatX, z: seatZ, facing: side < 0 ? 0 : Math.PI };
}

export function createFollower(rider: Rider): Follower {
  let seat = rider.seat;
  let target = poseOf(rider);
  let left = 0;
  const figure: Figure = { id: rider.id, look: lookOf(rider.id), ...target, seated: seat === null ? 0 : 1, walking: 0, stride: 0 };

  return {
    figure,
    get seat() {
      return seat;
    },
    goTo(next) {
      seat = next.seat;
      target = poseOf(next);
      left = GLIDE_SECONDS;
      if (Math.hypot(target.x - figure.x, target.z - figure.z) > JUMP) Object.assign(figure, target);
    },
    update(dt) {
      const share = left > dt ? dt / left : 1;
      const dx = (target.x - figure.x) * share, dz = (target.z - figure.z) * share;
      const walked = Math.hypot(dx, dz);
      left = Math.max(0, left - dt);
      figure.x += dx;
      figure.z += dz;
      figure.stride += walked * STRIDE;
      figure.facing += turnBetween(figure.facing, target.facing) * ease(14, dt);
      figure.walking += ((walked > 1e-4 && seat === null ? 1 : 0) - figure.walking) * ease(12, dt);
      figure.seated += ((seat === null ? 0 : 1) - figure.seated) * ease(9, dt);
    },
  };
}
