import type { Phase } from "./phase";
import type { Scenery } from "./ride";
import type { Weather } from "./weather";

/** 창밖의 시간대. "auto" 는 지금 서울의 시간대 */
export type TimeOfDay = "auto" | Phase;

export const EVENTS = ["none", "fireworks", "drones"] as const;
/** 한강 행사 */
export type RiverEvent = (typeof EVENTS)[number];

/** 창밖에 고른 것 */
export type OutsideChoice = { scenery: Scenery; event: RiverEvent; timeOfDay: TimeOfDay; weather: Weather };

export const DEFAULT_CHOICE: OutsideChoice = { scenery: "live", event: "none", timeOfDay: "auto", weather: "clear" };

/** 행사는 해가 진 뒤에 열린다 */
export const isDark = (phase: Phase) => phase === "evening" || phase === "night";

/**
 * 하나를 바꾸면 어울리지 않는 것도 함께 바꾼다(PRD 4장 FR-0505 규칙).
 * 행사를 고르면 풍경과 시간대를 행사에 맞추고, 낮이나 실제 운행을 고르면 행사를 끈다.
 *
 * @param now 지금 서울의 시간대
 */
export function choose(current: OutsideChoice, change: Partial<OutsideChoice>, now: Phase): OutsideChoice {
  const next = { ...current, ...change };
  if (next.event === "none") return next;
  const dark = isDark(next.timeOfDay === "auto" ? now : next.timeOfDay);
  if (!change.event) return dark && next.scenery !== "live" ? next : { ...next, event: "none" };
  return {
    ...next,
    scenery: next.scenery !== "live" ? next.scenery : next.event === "drones" ? "jamsil" : "dangsan",
    timeOfDay: dark ? next.timeOfDay : "night",
  };
}
