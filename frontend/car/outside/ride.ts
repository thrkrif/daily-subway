import type { TrainState } from "../trainClock";
import type { Railway } from "./railway";

/** 창밖 풍경(PRD FR-0505). "live" 는 실제 운행 */
export const SCENERIES = ["live", "dangsan", "jamsil"] as const;
export type Scenery = (typeof SCENERIES)[number];

/** 한강 풍경에서 달리는 속도 */
const CRUISE_SPEED = 6;
/** 이름난 건물이 곧 보이도록 강 한가운데에서 조금 앞서 시작한다 */
const CRUISE_START = [330, 250];

export type RideState = {
  /** 창밖에 보여 줄 선로 위 위치 */
  track: number;
  /** 한강 풍경이면 그 강의 차례(`railway.rivers` 의 번호) */
  river: number | null;
  speed: number;
  doors: number;
};

/** 창밖에 무엇을 보여 줄지 정한다. 역 안내는 언제나 실제 열차를 따르므로 여기서 다루지 않는다 */
export function createRide(railway: Pick<Railway, "rivers">) {
  let cruise: { river: number; track: number } | null = null;
  /** "동작 줄이기" 설정일 때 멈춰 둔 위치 */
  let stillTrack: number | null = null;

  return {
    setScenery(scenery: Scenery) {
      const river = SCENERIES.indexOf(scenery) - 1;
      cruise = river < 0 ? null : { river, track: railway.rivers[river].middle - CRUISE_START[river] };
    },
    at(train: TrainState, dt: number, still: boolean): RideState {
      if (cruise) {
        if (!still) cruise.track += CRUISE_SPEED * dt;
        return { ...cruise, speed: CRUISE_SPEED, doors: 0 };
      }
      if (!still) stillTrack = null;
      else if (stillTrack === null || train.phase === "dwell") stillTrack = train.track;
      return { track: stillTrack ?? train.track, river: null, speed: train.speed, doors: train.doors };
    },
  };
}
