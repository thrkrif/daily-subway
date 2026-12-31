import type { LoopLine } from "@/lines/lines";

/** 떠나며 속도를 올리는 시간, 멈추며 줄이는 시간, 역에 서 있는 시간(초) */
const DEPART_SECONDS = 4;
const BRAKE_SECONDS = 5;
export const DWELL_SECONDS = 20;

/** 창밖이 흐르는 가장 빠른 속도. 단위는 객차 엔진의 길이 / 초 */
export const MAX_SPEED = 9;

export type TrainPhase = "depart" | "run" | "brake" | "dwell";

export type TrainState = {
  phase: TrainPhase;
  /** 향하고 있거나 서 있는 역의 차례(`stations` 의 번호) */
  nextStation: number;
  /** 도착까지 남은 초. 서 있으면 0 */
  secondsToArrival: number;
  /** 떠나기까지 남은 초. 서 있지 않으면 0 */
  secondsToDeparture: number;
  speed: number;
  /** 첫 역에서 잰 선로 위 위치. 0 이상 `loopLength` 미만 */
  track: number;
  /** 문이 열린 정도. 0 은 닫힘, 1 은 다 열림 */
  doors: number;
};

export type TrainClock = {
  loopSeconds: number;
  loopLength: number;
  /** 역마다 첫 역에서 잰 선로 위 위치 */
  stationTracks: readonly number[];
  at(epochMillis: number): TrainState;
};

/**
 * 열차 위치를 시각만으로 계산한다(ARCHITECTURE 4.2). 같은 시각이면 누가 계산해도 같다.
 *
 * 1970년 1월 1일 0시(UTC)에 첫 역을 떠난 열차가 쉬지 않고 도는 것으로 본다.
 */
export function createTrainClock(line: Pick<LoopLine, "stations" | "run">): TrainClock {
  const { stations, run } = line;

  let loopSeconds = 0;
  let loopLength = 0;
  // 구간 i 는 역 i 를 떠나 다음 역에 서 있다가 떠나기 직전까지다
  const segments = stations.map((_, i) => {
    const nextStation = (i + 1) % stations.length;
    const runSeconds = run[stations[nextStation]];
    const length = MAX_SPEED * (runSeconds - DEPART_SECONDS / 2 - BRAKE_SECONDS / 2);
    const segment = { nextStation, runSeconds, length, startSeconds: loopSeconds, startTrack: loopLength };
    loopSeconds += runSeconds + DWELL_SECONDS;
    loopLength += length;
    return segment;
  });

  function at(epochMillis: number): TrainState {
    const seconds = (epochMillis / 1000) % loopSeconds;
    const segment = segments.findLast((s) => s.startSeconds <= seconds) ?? segments[0];
    const t = seconds - segment.startSeconds;
    const brakeAt = segment.runSeconds - BRAKE_SECONDS;

    let phase: TrainPhase;
    let speed: number;
    let moved: number;
    if (t < DEPART_SECONDS) {
      phase = "depart";
      speed = (MAX_SPEED * t) / DEPART_SECONDS;
      moved = (speed * t) / 2;
    } else if (t < brakeAt) {
      phase = "run";
      speed = MAX_SPEED;
      moved = MAX_SPEED * (t - DEPART_SECONDS / 2);
    } else if (t < segment.runSeconds) {
      const left = segment.runSeconds - t;
      phase = "brake";
      speed = (MAX_SPEED * left) / BRAKE_SECONDS;
      moved = segment.length - (speed * left) / 2;
    } else {
      phase = "dwell";
      speed = 0;
      moved = segment.length;
    }

    return {
      phase,
      nextStation: segment.nextStation,
      secondsToArrival: Math.max(0, segment.runSeconds - t),
      secondsToDeparture: phase === "dwell" ? segment.runSeconds + DWELL_SECONDS - t : 0,
      speed,
      track: (segment.startTrack + moved) % loopLength,
      doors: phase === "dwell" ? doorsAt(t - segment.runSeconds) : 0,
    };
  }

  return { loopSeconds, loopLength, stationTracks: segments.map((segment) => segment.startTrack), at };
}

/** 서고 1초 뒤부터 1초 동안 열리고, 떠나기 1.2초 전에 다 닫힌다. */
function doorsAt(dwellSeconds: number) {
  return Math.min(1, Math.max(0, Math.min(dwellSeconds - 1, DWELL_SECONDS - 1.2 - dwellSeconds)));
}
