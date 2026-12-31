import * as THREE from "three";
import type { ViewMode } from "../view";

/** 한강 행사가 열리는 자리 */
export type Stage = {
  /** 불꽃이 터지는 자리의 한가운데와, 좌우·위아래로 벗어나는 거리 */
  x: number;
  y: number;
  wide: number;
  high: number;
  /** 불꽃 하나의 반지름 */
  burst: number;
  /** 드론이 그리는 그림의 크기와 높이 */
  figure: number;
  figureY: number;
};

/** 행사까지의 앞뒤 거리 */
export const STAGE_Z = -128;

/** 시점마다 행사가 화면 가운데 하늘에 오도록 자리를 맞춘다 */
export function stageFor(view: ViewMode, camera: THREE.PerspectiveCamera): Stage {
  const { clamp, lerp, degToRad } = THREE.MathUtils;
  const tall = clamp((1.25 - camera.aspect) / 0.7, 0, 1);
  const halfScreen = 140 * Math.tan(degToRad(camera.fov) / 2) * camera.aspect;
  if (view === "window") {
    return { x: camera.position.x + 22, wide: Math.min(62, halfScreen * 0.62), y: 22.5, high: 4, burst: lerp(14.5, 13, tall), figure: lerp(14, 11, tall), figureY: 26 };
  }
  // 비스듬한 시점은 왼쪽을 보고 있어 그만큼 옮긴다
  const x = camera.position.x - (view === "cutaway" ? 70 : 0);
  return {
    x, wide: Math.min(58, halfScreen * 0.62), y: lerp(14.5, 19, tall), high: lerp(2.5, 5, tall),
    burst: lerp(10.5, 11, tall), figure: lerp(9.5, 11, tall), figureY: lerp(18, 23, tall),
  };
}

/** 행사의 빛. 강물과 객차 안을 물들인다 */
export type Flash = { color: THREE.Color; x: number };
