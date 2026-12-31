import { choose, type OutsideChoice, type RiverEvent, type TimeOfDay } from "@/car/outside/choice";
import { phaseAt } from "@/car/outside/phase";
import type { Scenery } from "@/car/outside/ride";
import type { Weather } from "@/car/outside/weather";
import { Choice } from "./Choice";

const SCENERIES: { value: Scenery; label: string }[] = [
  { value: "live", label: "실제 운행" },
  { value: "dangsan", label: "당산 한강" },
  { value: "jamsil", label: "잠실 한강" },
];
const EVENTS: { value: RiverEvent; label: string }[] = [
  { value: "none", label: "없음" },
  { value: "fireworks", label: "불꽃놀이" },
  { value: "drones", label: "드론쇼" },
];
const TIMES_OF_DAY: { value: TimeOfDay; label: string }[] = [
  { value: "auto", label: "실시간" },
  { value: "morning", label: "아침" },
  { value: "day", label: "낮" },
  { value: "evening", label: "노을" },
  { value: "night", label: "밤" },
];
const WEATHERS: { value: Weather; label: string }[] = [
  { value: "clear", label: "맑음" },
  { value: "snow", label: "눈" },
  { value: "rain", label: "비" },
];

/** 창밖의 풍경, 행사, 시간대, 날씨. 하나를 고르면 어울리게 다른 것도 바뀔 수 있다 */
export function OutsideChoices({ value, onChange }: { value: OutsideChoice; onChange(next: OutsideChoice): void }) {
  const change = (part: Partial<OutsideChoice>) => onChange(choose(value, part, phaseAt(Date.now())));
  return (
    <>
      <Choice legend="창밖 풍경" options={SCENERIES} value={value.scenery} onChange={(scenery) => change({ scenery })} />
      <Choice legend="한강 행사" options={EVENTS} value={value.event} onChange={(event) => change({ event })} />
      <Choice legend="창밖 시간대" options={TIMES_OF_DAY} value={value.timeOfDay} onChange={(timeOfDay) => change({ timeOfDay })} />
      <Choice legend="창밖 날씨" options={WEATHERS} value={value.weather} onChange={(weather) => change({ weather })} />
    </>
  );
}
