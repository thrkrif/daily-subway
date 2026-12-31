/** 창밖의 시간대(PRD FR-0505) */
export const PHASES = ["morning", "day", "evening", "night"] as const;
export type Phase = (typeof PHASES)[number];

const SEOUL_OFFSET_HOURS = 9;

/** 서울 시각의 시간대. 서울에는 서머타임이 없다 */
export function phaseAt(epochMillis: number): Phase {
  const hour = Math.floor(epochMillis / 3_600_000 + SEOUL_OFFSET_HOURS) % 24;
  if (hour >= 5 && hour < 10) return "morning";
  if (hour >= 10 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
}

/** 맑은 날 시간대마다의 색과 밝기. 값은 시험판을 따른다. 날씨는 `paletteFor` 가 더한다 */
export type BasePalette = {
  sky: { top: string; low: string; glow: string; glowPower: number };
  /** 해나 달. `height` 는 떠 있는 높이의 비율 */
  disc: { color: string; size: number; height: number; halo: number; visible: boolean };
  clouds: { color: string; opacity: number };
  /** `glint` 는 해나 달이 비친 빛의 세기 */
  water: { deep: string; glint: number };
  land: string;
  /** 건물에 덧입히는 색. 멀리 있는 건물은 하늘빛에 가깝다 */
  building: { near: string; far: string };
  /** 나무와 구조물에 덧입히는 색 */
  tree: string;
  structure: string;
  landmark: string;
  hill: string;
  sun: { color: string; intensity: number };
  /** 객차 안을 고르게 밝히는 빛 */
  inside: { color: string; intensity: number };
  /** 유리창이 뿌연 정도 */
  glass: number;
};

export const PALETTES: Record<Phase, BasePalette> = {
  morning: {
    sky: { top: "#7fb6e2", low: "#fbe3c4", glow: "#ffd79a", glowPower: 0.35 },
    disc: { color: "#fff0c4", size: 12, height: 0.8, halo: 0.32, visible: true },
    clouds: { color: "#fff3e6", opacity: 0.94 },
    water: { deep: "#4c7d9b", glint: 1.1 }, land: "#a9b0a2",
    building: { near: "#f3ece6", far: "#c3ccd8" },
    tree: "#ffffff", structure: "#ffffff", landmark: "#ffffff", hill: "#ffffff",
    sun: { color: "#ffe0b0", intensity: 1.9 },
    inside: { color: "#fff4e6", intensity: 2.65 },
    glass: 0.16,
  },
  day: {
    sky: { top: "#3f94dd", low: "#d3eaf6", glow: "#fff2c0", glowPower: 0.35 },
    disc: { color: "#fffdf0", size: 10, height: 1, halo: 0.32, visible: true },
    clouds: { color: "#ffffff", opacity: 0.94 },
    water: { deep: "#2b6d9c", glint: 1 }, land: "#96a58f",
    building: { near: "#ffffff", far: "#c4d5e2" },
    tree: "#ffffff", structure: "#ffffff", landmark: "#ffffff", hill: "#ffffff",
    sun: { color: "#fff3dc", intensity: 2.1 },
    inside: { color: "#ffffff", intensity: 2.7 },
    glass: 0.16,
  },
  evening: {
    sky: { top: "#5f4a78", low: "#ffb069", glow: "#ff8a4a", glowPower: 1.1 },
    disc: { color: "#ffe2a4", size: 16, height: 0.62, halo: 0.6, visible: true },
    clouds: { color: "#ff9f86", opacity: 0.94 },
    water: { deep: "#4d3f5e", glint: 1.5 }, land: "#57443f",
    building: { near: "#ffffff", far: "#c79a92" },
    tree: "#d9b9a7", structure: "#d9b9a7", landmark: "#e4c2af", hill: "#d7b7a5",
    sun: { color: "#ff9d55", intensity: 2.6 },
    inside: { color: "#ffe2cb", intensity: 2.3 },
    glass: 0.08,
  },
  night: {
    sky: { top: "#070d1f", low: "#2a3a66", glow: "#9fb4e8", glowPower: 0.35 },
    disc: { color: "#fbf6e2", size: 9, height: 0.95, halo: 0.42, visible: true },
    clouds: { color: "#33426c", opacity: 0.55 },
    water: { deep: "#0b1630", glint: 0.75 }, land: "#141c2b",
    building: { near: "#ffffff", far: "#8d99c2" },
    tree: "#73737c", structure: "#878791", landmark: "#9e9e9e", hill: "#595959",
    sun: { color: "#a9bfff", intensity: 0.35 },
    inside: { color: "#fbfaf4", intensity: 2.6 },
    glass: 0.045,
  },
};
