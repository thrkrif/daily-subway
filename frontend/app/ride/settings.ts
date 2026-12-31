import type { Quality } from "@/car/engine";

const QUALITY_KEY = "subway.quality";

/** 저장할 수 없는 브라우저(사생활 보호 모드 등)에서는 기억하지 않고 처음 값을 쓴다. */
export function loadQuality(): Quality {
  try {
    return localStorage.getItem(QUALITY_KEY) === "light" ? "light" : "high";
  } catch {
    return "high";
  }
}

export function saveQuality(quality: Quality) {
  try {
    localStorage.setItem(QUALITY_KEY, quality);
  } catch {}
}
