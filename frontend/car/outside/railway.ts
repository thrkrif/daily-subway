import type { LoopLine } from "@/lines/lines";
import type { TrainClock } from "../trainClock";

export type Railway = {
  /** 한 바퀴의 길이 */
  length: number;
  isRiver(track: number): boolean;
  /** `from` 에서 `to` 까지. 한 바퀴를 도는 선로라 가까운 쪽으로 잰다. 앞이 + */
  distance(from: number, to: number): number;
};

/** 한강 구간의 앞뒤 1할은 역이 있는 강가다 */
const SHORE = 0.1;

export function createRailway(line: Pick<LoopLine, "stations" | "river">, clock: Pick<TrainClock, "loopLength" | "stationTracks">): Railway {
  const { loopLength: length, stationTracks } = clock;
  const wrap = (track: number) => ((track % length) + length) % length;
  const distance = (from: number, to: number) => wrap(to - from + length / 2) - length / 2;
  const rivers = line.river.inner.map((name) => {
    const index = line.stations.indexOf(name);
    const start = stationTracks[index];
    return { start, length: distance(start, stationTracks[(index + 1) % stationTracks.length]) };
  });

  return {
    length,
    distance,
    isRiver: (track) =>
      rivers.some((river) => {
        const passed = distance(river.start, track) / river.length;
        return passed > SHORE && passed < 1 - SHORE;
      }),
  };
}
