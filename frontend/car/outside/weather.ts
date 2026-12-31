import * as THREE from "three";
import { PALETTES, type BasePalette, type Phase } from "./phase";

export const WEATHERS = ["clear", "snow", "rain"] as const;
export type Weather = (typeof WEATHERS)[number];

/** 시간대와 날씨를 함께 반영한 색과 밝기 */
export type Palette = BasePalette & {
  /** 멀리 있는 것이 하늘빛에 묻히는 거리 */
  fog: { near: number; far: number };
  /** 잔물결의 세기와, 빗방울이 만드는 동그라미 */
  ripples: { strength: number; rain: boolean };
  /** 윗면을 덮는 눈이나 적시는 비 */
  cover: { color: string; amount: number };
  /** 무지개의 진하기. 0 이면 뜨지 않는다 */
  rainbow: number;
  falling: Falling | null;
};

export type Falling = {
  kind: "snow" | "rain";
  color: string;
  opacity: number;
  speed: number;
  /** 유리창에 맺힌 물방울이나 성에의 밝기 */
  film: number;
};

type Sky = { top: string; low: string; glow: string; deep: string };
type WeatherColors = {
  /** 풍경이 `haze` 색에 물드는 정도 */
  mix: number;
  sun: number;
  fog: { near: number; far: number };
  cover: number;
  opacity: number;
  speed: number;
  glint: number;
  ripples: number;
  phases: Record<Phase, Sky & { haze: string; cover: string; color: string; cloud: string }>;
};

/** 쉬어 가는 풍경이다. 눈은 햇살 속 함박눈, 비는 하늘이 밝은 여우비(PRD 4장 FR-0505 규칙) */
const COLORS: Record<Exclude<Weather, "clear">, WeatherColors> = {
  snow: {
    mix: 0.42, sun: 0.6, fog: { near: 80, far: 540 }, cover: 0.92, opacity: 0.95, speed: 1.05, glint: 0.8, ripples: 0.8,
    phases: {
      morning: { top: "#9cc6ee", low: "#ffe6da", glow: "#ffd9b8", deep: "#7ba6c4", haze: "#f3ece8", cover: "#fff8f3", color: "#ffffff", cloud: "#fff7f0" },
      day: { top: "#7fbdf0", low: "#eaf5ff", glow: "#fff4d8", deep: "#6ba3cb", haze: "#e3eef8", cover: "#fbfdff", color: "#ffffff", cloud: "#ffffff" },
      evening: { top: "#8c80c0", low: "#ffc2ae", glow: "#ffab8a", deep: "#7a6a9a", haze: "#e2bfc4", cover: "#ffe3dc", color: "#fff4ee", cloud: "#ffc3b8" },
      night: { top: "#15224d", low: "#5567a6", glow: "#b9c8ff", deep: "#1f3163", haze: "#45568c", cover: "#93a4cf", color: "#eef3ff", cloud: "#54649c" },
    },
  },
  rain: {
    mix: 0.22, sun: 0.5, fog: { near: 95, far: 560 }, cover: 0.14, opacity: 0.34, speed: 8.5, glint: 0.55, ripples: 0.9,
    phases: {
      morning: { top: "#7db9dc", low: "#fff0d8", glow: "#ffe2a8", deep: "#4f93a8", haze: "#dbe6e2", cover: "#7fa9b8", color: "#ffffff", cloud: "#fff6ea" },
      day: { top: "#5fb0dd", low: "#dff5f3", glow: "#fff3c4", deep: "#3a8ba6", haze: "#c3e0e6", cover: "#6fa6bd", color: "#ffffff", cloud: "#ffffff" },
      evening: { top: "#7566a8", low: "#ffb793", glow: "#ff9d78", deep: "#5f5288", haze: "#c79bb0", cover: "#8a6f9a", color: "#fff0e6", cloud: "#ffad9e" },
      night: { top: "#0d1a42", low: "#3b5697", glow: "#9fb8f5", deep: "#142556", haze: "#2c417a", cover: "#24386c", color: "#cfe0ff", cloud: "#3e5190" },
    },
  },
};

const blend = (color: string, toward: string, amount: number) => `#${new THREE.Color(color).lerp(new THREE.Color(toward), amount).getHexString()}`;

export function paletteFor(phase: Phase, weather: Weather): Palette {
  const base = PALETTES[phase];
  if (weather === "clear") {
    return { ...base, fog: { near: 110, far: 560 }, ripples: { strength: 1, rain: false }, cover: { color: "#ffffff", amount: 0 }, rainbow: 0, falling: null };
  }
  const colors = COLORS[weather], { top, low, glow, deep, haze, cover, color, cloud } = colors.phases[phase];
  const rain = weather === "rain", night = phase === "night";
  return {
    ...base,
    sky: { top, low, glow, glowPower: phase === "evening" ? 0.7 : base.sky.glowPower },
    // 비 오는 낮에는 해를 구름 뒤로 감추고 빛만 남긴다
    disc: { ...base.disc, visible: !rain || night, halo: base.disc.halo * (rain ? 0.6 : 1) },
    clouds: { ...base.clouds, color: cloud },
    water: { deep, glint: base.water.glint * colors.glint },
    land: blend(base.land, haze, colors.mix * 0.3),
    // 밤에는 창문의 불빛이 살도록 건물을 그대로 둔다
    building: night ? base.building : { near: blend(base.building.near, haze, colors.mix * 0.35), far: blend(base.building.far, haze, colors.mix * 0.35) },
    sun: { ...base.sun, intensity: base.sun.intensity * colors.sun },
    fog: colors.fog,
    ripples: { strength: colors.ripples, rain },
    cover: { color: cover, amount: colors.cover },
    rainbow: !rain || night ? 0 : phase === "evening" ? 0.42 : 0.55,
    falling: {
      kind: weather,
      color,
      opacity: colors.opacity * (rain && night ? 0.7 : 1),
      speed: colors.speed,
      film: night ? 0.6 : phase === "evening" ? 0.86 : 1,
    },
  };
}
