import type { Railway } from "./railway";
import type { RideState } from "./ride";

/** 한강에서 보이는 이름난 곳. 창 하나에 들어오도록 모아 두어 실제 방향과 거리는 다르다 */
export type Landmark = {
  /** 보이는 강의 차례. null 이면 어디서나 보인다 */
  river: number | null;
  /** 그 강의 한가운데를 지날 때의 자리 */
  x: number;
  /** 열차가 간 거리에 견주어 지나가는 비율 */
  share: number;
  /** 실제 운행에서, 강 한가운데의 앞뒤로 이만큼까지 보인다 */
  reach: number;
  /** 되풀이해 나타나는 간격 */
  gap: number;
  /** 실제 운행에서도 앞뒤로 이어 붙인다 */
  endless?: boolean;
};

const wrap = (x: number, size: number) => ((((x + size / 2) % size) + size) % size) - size / 2;

/** `copies` 가 3이면 앞뒤로 `gap` 만큼 떨어진 곳에도 하나씩 더 있다 */
export function landmarkAt({ river, x, share, reach, gap, endless }: Landmark, ride: Pick<RideState, "track" | "river">, railway: Pick<Railway, "rivers" | "distance">) {
  const { middle } = railway.rivers[river ?? 0];
  const passed = ride.river === null ? railway.distance(middle, ride.track) : ride.track - middle;
  const at = x - passed * share;
  const repeated = ride.river !== null || river === null;
  return {
    x: repeated ? wrap(at, gap) : at,
    visible: river === null || (ride.river === null ? Math.abs(passed) < reach : ride.river === river),
    copies: repeated || endless ? 3 : 1,
  };
}

export const NAMSAN_X = -128;
export const NAMSAN_GAP = 620;

/** 남산이 지나가는 비율. 한 바퀴를 돌아도 끊기지 않고, 잠실에서 롯데월드타워와 겹치지 않는 값을 고른다 */
export function namsanShare({ length, rivers: [dangsan, jamsil] }: Pick<Railway, "length" | "rivers">): number {
  const shares = [5, 4, 6, 3, 7].map((times) => (times * NAMSAN_GAP) / length);
  return shares.find((share) => Math.abs(wrap(NAMSAN_X - (jamsil.middle - dangsan.middle) * share, NAMSAN_GAP)) > 200) ?? shares[0];
}
