import type { Quality } from "@/car/engine";
import { SCENERIES, type Scenery } from "@/car/outside/ride";
import { WEATHERS, type Weather } from "@/car/outside/weather";
import { MUSIC, type SoundChoice } from "./sound/sound";

/** 고를 수 있는 NPC 수(PRD P-12) */
export const NPC_COUNTS = [0, 10, 20] as const;
export type NpcCount = (typeof NPC_COUNTS)[number];

const QUALITY_KEY = "subway.quality";
const NPC_KEY = "subway.npcCount";
const SCENERY_KEY = "subway.scenery";
const WEATHER_KEY = "subway.weather";
const GUIDE_KEY = "subway.guide";
const MUSIC_KEY = "subway.music";
const TRAIN_SOUND_KEY = "subway.trainSound";

/** 저장할 수 없는 브라우저(사생활 보호 모드 등)에서는 기억하지 않고 처음 값을 쓴다. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export const loadQuality = (): Quality => (read(QUALITY_KEY) === "light" ? "light" : "high");
export const saveQuality = (quality: Quality) => write(QUALITY_KEY, quality);

export const loadNpcCount = (): NpcCount => NPC_COUNTS.find((count) => String(count) === read(NPC_KEY)) ?? 10;
export const saveNpcCount = (count: NpcCount) => write(NPC_KEY, String(count));

export const loadScenery = (): Scenery => SCENERIES.find((scenery) => scenery === read(SCENERY_KEY)) ?? "live";
export const saveScenery = (scenery: Scenery) => write(SCENERY_KEY, scenery);

export const loadWeather = (): Weather => WEATHERS.find((weather) => weather === read(WEATHER_KEY)) ?? "clear";
export const saveWeather = (weather: Weather) => write(WEATHER_KEY, weather);

/** 천장 LED 의 노선을 펼쳐 둘지. 처음에는 펼친다 */
export const loadGuideOpen = () => read(GUIDE_KEY) !== "closed";
export const saveGuideOpen = (open: boolean) => write(GUIDE_KEY, open ? "open" : "closed");

/** 소리는 꺼 두고 시작한다. 듣던 음악이 있는 사람이 많다 */
export const loadSound = (): SoundChoice => ({
  music: MUSIC.find((music) => music === read(MUSIC_KEY)) ?? "none",
  train: read(TRAIN_SOUND_KEY) === "on",
});
export function saveSound({ music, train }: SoundChoice) {
  write(MUSIC_KEY, music);
  write(TRAIN_SOUND_KEY, train ? "on" : "off");
}
