import type { TrainState } from "./trainClock";

/** 객차 안 화면에 나오는 역 안내 */
export type StationSign = { label: "이번 역" | "다음 역"; station: string };

export function stationSign({ phase, nextStation }: TrainState, stations: readonly string[]): StationSign {
  return { label: phase === "brake" || phase === "dwell" ? "이번 역" : "다음 역", station: stations[nextStation] };
}

export type Announcement = {
  main: string;
  sub: string;
  /** 접었을 때의 한 줄 */
  short: { main: string; sub: string };
  /** 스크린리더가 읽는 말. 남은 시간이 바뀔 때마다 다시 읽지 않게 시간은 뺀다 */
  spoken: string;
};

/** 문이 닫히기 시작한다고 알리는 때(떠나기 전 초) */
const CLOSING_SECONDS = 2.4;
const DOOR_SIDE = "내리실 문은 왼쪽입니다";

/** 천장 LED 의 안내 문구(PRD FR-0506). 문구는 시안을 따른다 */
export function announce(train: TrainState, stations: readonly string[]): Announcement {
  const { phase, nextStation, secondsToArrival, secondsToDeparture } = train;
  const station = stations[nextStation];
  if (phase === "dwell") {
    const closing = secondsToDeparture < CLOSING_SECONDS;
    const main = `이번 역은 ${station}역입니다`;
    return { main, sub: closing ? "문이 닫힙니다" : DOOR_SIDE, short: { main: `이번 역 ${station}`, sub: closing ? "문이 닫혀요" : "정차 중" }, spoken: `${main}. ${DOOR_SIDE}.` };
  }
  if (phase === "brake") {
    const main = `곧 ${station}역에 도착합니다`;
    return { main, sub: DOOR_SIDE, short: { main: `곧 ${station}`, sub: "도착" }, spoken: `${main}.` };
  }
  const main = `다음 역은 ${station}역입니다`;
  const left = `약 ${remaining(secondsToArrival)}`;
  const previous = stations[(nextStation - 1 + stations.length) % stations.length];
  return { main, sub: phase === "depart" ? `${previous}역 출발` : `도착까지 ${left}`, short: { main: `다음 역 ${station}`, sub: left }, spoken: `${main}.` };
}

/** 시간표처럼 30초 단위로 올린다 */
function remaining(seconds: number): string {
  const halves = Math.max(1, Math.ceil(seconds / 30)), minutes = Math.floor(halves / 2);
  return [minutes && `${minutes}분`, halves % 2 && "30초"].filter(Boolean).join(" ");
}

export type RouteStop = { station: string; state: "past" | "left" | "here" | "next" | "ahead" };

/** 지금 역의 앞뒤 두 역씩. `left` 는 방금 떠난 역이다 */
export function nearbyStops({ phase, nextStation }: TrainState, stations: readonly string[]): RouteStop[] {
  const stopped = phase === "dwell";
  const states: RouteStop["state"][] = ["past", stopped ? "past" : "left", stopped ? "here" : "next", "ahead", "ahead"];
  return states.map((state, i) => ({ state, station: stations[(nextStation + i - 2 + stations.length) % stations.length] }));
}
