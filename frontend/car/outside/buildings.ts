import * as THREE from "three";
import { hash } from "../random";
import type { createCover } from "./cover";
import type { Phase } from "./phase";
import { KINDS, type Kind } from "./town";

/** 창문 무늬의 종류. 아침은 낮과 같다 */
type Light = "day" | "evening" | "night";
const lightOf = (phase: Phase): Light => (phase === "morning" ? "day" : phase);

const CELLS = 8;
const CELL = 64;
const WALL: Record<Light, readonly string[]> = {
  day: ["#f4f0e8", "#9dbbd0", "#ffffff"],
  evening: ["#b88f80", "#6f5a70", "#a87f72"],
  night: ["#1b2335", "#111a2d", "#20283a"],
};
const LINE: Record<Light, string> = { day: "#ffffff", evening: "#8a6a66", night: "#141b2b" };
const SHADE: Record<Light, string> = { day: "#cbc6bc", evening: "#7d5d5c", night: "#0f1524" };
/** 한 칸 안에서 창문의 자리와 크기 */
const WINDOW = [[5, 10, 54, 40], [4, 3, 57, 52], [14, 12, 36, 36]] as const;
/** 불이 켜진 창문의 비율 */
const LIT_SHARE: Record<Light, readonly number[]> = { day: [0, 0, 0], evening: [0.3, 0.3, 0.3], night: [0.52, 0.42, 0.46] };
/** 불 켜진 창문의 색 */
export const LAMPS = ["#ffd894", "#ffe9bd", "#ffc56e", "#e4ecff"];

/** 창문 한 칸의 위아래 색 */
function windowColors(light: Light, on: boolean, random: number, lamp: number): [string, string] {
  if (on) return [LAMPS[Math.floor(lamp * LAMPS.length)], light === "night" ? "#e9a85c" : "#ffb765"];
  if (light === "night") return ["#2a3752", "#1d2740"];
  if (light === "evening") return ["#8d7088", "#5d4c63"];
  const k = Math.round(random * 22);
  return [`rgb(${150 + k},${184 + k},${210 + k})`, `rgb(${104 + k},${138 + k},${166 + k})`];
}

function drawDetail(g: CanvasRenderingContext2D, kind: Kind, light: Light, x: number, y: number, random: number) {
  if (kind === 0) {
    // 베란다 난간
    g.fillStyle = LINE[light];
    g.fillRect(x + 31, y + 10, 3, 40);
    g.fillStyle = SHADE[light];
    g.fillRect(x + 5, y + 36, 54, 2);
    for (let i = 0; i < 9; i++) g.fillRect(x + 7 + i * 6, y + 36, 1.5, 14);
    g.fillRect(x, y + 55, 64, 3);
  } else if (kind === 1) {
    // 유리에 비친 빛
    g.fillStyle = "rgba(255,255,255,.16)";
    g.beginPath();
    g.moveTo(x + 4, y + 40);
    g.lineTo(x + 34, y + 3);
    g.lineTo(x + 48, y + 3);
    g.lineTo(x + 4, y + 54);
    g.fill();
  } else {
    // 창틀과 에어컨 실외기
    g.fillStyle = LINE[light];
    g.fillRect(x + 31, y + 12, 2.5, 36);
    g.fillStyle = SHADE[light];
    g.fillRect(x + 11, y + 48, 42, 4);
    if (random > 0.72) {
      g.fillStyle = light === "night" ? "#39435a" : "#dfe3e6";
      g.fillRect(x + 38, y + 52, 14, 9);
    }
  }
}

/** 되풀이해 붙이는 무늬 */
function createPattern(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) draw(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

const createWall = (kind: Kind, light: Light) =>
  createPattern(CELLS * CELL, (g) => {
    g.fillStyle = WALL[light][kind];
    g.fillRect(0, 0, CELLS * CELL, CELLS * CELL);
    const [left, top, width, height] = WINDOW[kind];
    for (let i = 0; i < CELLS * CELLS; i++) {
      const x = (i % CELLS) * CELL, y = Math.floor(i / CELLS) * CELL;
      const random = hash(i, 90 + kind);
      const [upper, lower] = windowColors(light, random < LIT_SHARE[light][kind], random, hash(i, 94 + kind));
      const gradient = g.createLinearGradient(0, y + top, 0, y + top + height);
      gradient.addColorStop(0, upper);
      gradient.addColorStop(1, lower);
      g.fillStyle = gradient;
      g.fillRect(x + left, y + top, width, height);
      drawDetail(g, kind, light, x, y, random);
    }
  });

/** 63빌딩의 금빛 유리 */
function createGold(light: Light): THREE.Texture {
  const frame = { day: "#d9a441", evening: "#c98a4c", night: "#3a2d1c" }[light];
  const litShare = { day: 0, evening: 0.25, night: 0.45 }[light];
  const glass = (random: number) => {
    if (random < litShare) return "#ffe2a0";
    if (light === "night") return "#5a4526";
    const [r, g, b] = light === "evening" ? [226 + random * 28, 150 + random * 40, 88 + random * 30] : [232 + random * 22, 188 + random * 34, 96 + random * 50];
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  };
  const texture = createPattern(256, (g) => {
    g.fillStyle = frame;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i++) {
      g.fillStyle = glass(hash(i, 97));
      g.fillRect((i % 16) * 16 + 1.5, Math.floor(i / 16) * 16 + 2, 13, 11);
    }
  });
  texture.repeat.set(1 / 7, 1 / 9);
  return texture;
}

/** 시간대에 맞는 건물 무늬. 처음 쓸 때 만들어 두고 다시 쓴다 */
export function createFacades() {
  const walls: Partial<Record<Light, THREE.Texture[]>> = {};
  const golds: Partial<Record<Light, THREE.Texture>> = {};
  return {
    walls: (phase: Phase) => (walls[lightOf(phase)] ??= KINDS.map((kind) => createWall(kind, lightOf(phase)))),
    gold: (phase: Phase) => (golds[lightOf(phase)] ??= createGold(lightOf(phase))),
    dispose() {
      for (const texture of [...Object.values(walls).flat(), ...Object.values(golds)]) texture.dispose();
    },
  };
}

/** 창문 무늬를 건물 크기에 맞춰 되풀이한다. 창문 한 칸의 크기는 건물 크기와 관계없이 같다 */
function createWallMaterial(cell: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
      #ifdef USE_INSTANCING
      vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      if (abs(normal.y) > .5) vMapUv = vec2(.002);
      else {
        vec2 cells = max(vec2(1.), floor(vec2(abs(normal.z) > .5 ? size.x : size.z, size.y) / vec2(${cell.toFixed(2)}, ${(cell * 0.9).toFixed(2)}) + .5));
        vMapUv = (cells * uv + floor(fract(instanceMatrix[3].z * vec2(3.17, 7.31)) * ${CELLS}.)) / ${CELLS}.;
      }
      #endif`);
  };
  material.customProgramCacheKey = () => `wall-${cell}`;
  return material;
}

/** 가까운 건물과 먼 건물의 벽. 먼 쪽은 창문을 크게 그려 아른거리지 않게 한다 */
export function createWalls(facades: ReturnType<typeof createFacades>, cover: ReturnType<typeof createCover>) {
  const near = KINDS.map(() => cover.apply(createWallMaterial(1.15)));
  const far = KINDS.map(() => cover.apply(createWallMaterial(1.7)));

  return {
    near,
    far,
    setPhase(phase: Phase, colors: { near: string; far: string }) {
      const maps = facades.walls(phase);
      for (const kind of KINDS) {
        for (const [material, color] of [[near[kind], colors.near], [far[kind], colors.far]] as const) {
          // 무늬가 처음 생길 때는 셰이더도 다시 만들어야 한다
          material.needsUpdate = material.map === null;
          material.map = maps[kind];
          material.color.set(color);
        }
      }
    },
  };
}
