import * as THREE from "three";
import { merge, Parts, type Span } from "../parts";
import { hash } from "../random";
import { LAMPS } from "./buildings";
import { bake } from "./shapes";

/** 몸체와, 해가 지면 켜지는 불빛. 원점은 땅 위다 */
export type LandmarkShape = { body: THREE.BufferGeometry; glow: THREE.BufferGeometry };

const lampAt = (i: number) => LAMPS[i % LAMPS.length];

/** 63빌딩: 아래가 넓고 허리가 들어간 금빛 건물 */
export function build63(): THREE.BufferGeometry {
  const outline = new THREE.Shape();
  outline.moveTo(-6, 0);
  outline.lineTo(6, 0);
  outline.quadraticCurveTo(4.1, 9, 3.9, 31);
  outline.lineTo(1.2, 34);
  outline.lineTo(-3.9, 32.2);
  outline.quadraticCurveTo(-4.1, 9, -6, 0);
  return bake(new THREE.ExtrudeGeometry(outline, { depth: 7, bevelEnabled: false, curveSegments: 14 }));
}

/** 가로 자리, 앞뒤 자리, 너비, 높이, 깊이, 벽과 층의 색 */
const YEOUIDO = [
  { x: -52, z: 0, width: 7, height: 35, depth: 6, wall: "#7d9bb3", floor: "#a9c3d6" },
  { x: -62, z: 4, width: 6, height: 27, depth: 6, wall: "#8aa7bd", floor: "#b5ccdb" },
  { x: -41, z: 2, width: 6.4, height: 28, depth: 6, wall: "#9db9cc", floor: "#c9dce8" },
  { x: -34.5, z: -2, width: 5, height: 21, depth: 5, wall: "#8fabc0", floor: "#bfd3e0" },
  { x: -72, z: 0, width: 6, height: 19, depth: 6, wall: "#b6a996", floor: "#d6cbb9" },
] as const;

/** 여의도 고층 건물과 국회의사당 */
export function buildYeouido(): LandmarkShape {
  const p = new Parts(), lamps = new Parts();
  for (const { x, z, width, height, depth, wall, floor } of YEOUIDO) {
    p.box([x - width / 2, x + width / 2], [0, height], [z - depth / 2, z + depth / 2], wall);
    for (let y = 1.2; y < height - 0.5; y += 1.15) {
      p.box([x - width / 2 - 0.03, x + width / 2 + 0.03], [y, y + 0.16], [z - depth / 2 - 0.03, z + depth / 2 + 0.03], floor);
    }
  }
  p.box([-43, -39], [28, 29.4], [0, 4], "#c9dce8");
  for (const x of [-55.5, -48.5]) {
    p.box([x - 0.22, x + 0.22], [0, 36.2], [3, 3.4], "#d8483c");
    lamps.box([x - 0.2, x + 0.2], [0, 36], [3.42, 3.5], "#ff7a64");
  }

  // 국회의사당
  p.box([3, 31], [0, 1], [-6, 7], "#d8d4ca").box([5, 29], [1, 7.4], [-4, 4.6], "#cfcabd").box([4, 30], [7.4, 8.4], [-5, 6], "#e6e2d8");
  for (let i = 0; i < 8; i++) p.pole(5.2 + i * 3.4, [1, 7.4], 5.4, 0.42, "#f3f0e8");
  p.add(new THREE.CylinderGeometry(5.2, 5.6, 1.4, 24).translate(17, 9, 0), "#dcd8cc");
  p.add(new THREE.SphereGeometry(5.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 1).translate(17, 9.7, 0), "#6fae9f");
  lamps.box([5, 29], [1.1, 1.5], [6, 6.1], "#ffe0a0").box([12, 22], [9.3, 9.7], [5.4, 5.5], "#c9ffe9");

  for (let i = 0; i < 90; i++) {
    const { x, z, width, height, depth } = YEOUIDO[i % YEOUIDO.length];
    const at = x + (hash(i, 101) - 0.5) * (width - 1), front = z + depth / 2 + 0.1;
    const y = 1.5 + Math.floor((hash(i, 102) * (height - 3)) / 1.15) * 1.15;
    lamps.box([at - 0.3, at + 0.3], [y, y + 0.6], [front, front + 0.08], lampAt(i));
  }
  return { body: bake(p.build()), glow: lamps.build() };
}

/** 봉우리의 가로·앞뒤 자리와 너비·높이·깊이 */
const PEAKS = [[0, 0, 62, 17, 22], [-46, 4, 44, 10, 18], [50, 4, 48, 11, 18], [18, 6, 34, 14, 18]] as const;

export function buildNamsan(): THREE.BufferGeometry {
  const peaks = PEAKS.map(([x, z, width, height, depth], peak) => {
    const g = new THREE.SphereGeometry(1, 44, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const { position } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      // 같은 자리의 꼭짓점은 같은 만큼 움직여야 이음매가 벌어지지 않는다
      const key = Math.round(position.getX(i) * 50) + Math.round(position.getZ(i) * 50) * 101;
      const rough = 1 + (hash(key, 110 + peak) - 0.5) * 0.09;
      position.setXYZ(i, position.getX(i) * width * rough + x, position.getY(i) * height * rough, position.getZ(i) * depth * rough + z);
    }
    g.computeVertexNormals();
    return g;
  });
  const geometry = merge(peaks);
  const { normal } = geometry.attributes;
  const colors = new Float32Array(normal.count * 3);
  const dark = new THREE.Color("#5f8f68"), light = new THREE.Color("#9dbb7d"), color = new THREE.Color();
  for (let i = 0; i < normal.count; i++) {
    const up = THREE.MathUtils.clamp(normal.getY(i) * 0.8 + hash(Math.floor(i / 3), 115) * 0.35, 0, 1);
    color.copy(dark).lerp(light, up).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** 남산 꼭대기의 서울타워 */
export function buildSeoulTower(): LandmarkShape {
  const p = new Parts()
    .cone([15.5, 18.5], 4.2, 3.8, "#d5d0c6").cone([18, 31], 1.25, 0.8, "#f2f3f3").cone([28.6, 29.6], 1.4, 3.1, "#dfe4e7")
    .cone([29.6, 31.2], 3.3, 3.3, "#f7f7f5").cone([31.2, 32.1], 3, 2.9, "#7f95a6").cone([32.1, 33.3], 3.1, 2.2, "#f3f3f0")
    .cone([33.3, 34.6], 1.5, 1.2, "#dfe4e7").cone([34.6, 37.5], 0.5, 0.42, "#e4574a").cone([37.5, 40], 0.4, 0.34, "#f7f7f5")
    .cone([40, 42.5], 0.32, 0.26, "#e4574a").cone([42.5, 45], 0.22, 0.08, "#f7f7f5");
  const lamps = new Parts()
    .cone([18.4, 28.6], 1.32, 0.95, "#6fc8ff").cone([31.3, 32], 3.08, 2.98, "#ffe6ad").cone([29.5, 29.8], 3.36, 3.36, "#6fc8ff")
    .ball([0, 45, 0], 0.45, "#ff6a5a");
  return { body: bake(p.build()), glow: lamps.build() };
}

/** 롯데월드타워의 높이마다의 반지름. 위로 갈수록 가늘어진다 */
const LOTTE = [[0, 5.2], [4, 5.3], [14, 4.7], [25, 3.7], [34, 2.6], [40, 1.7]] as const;

function lotteRadius(y: number): number {
  const above = Math.max(1, LOTTE.findIndex(([height]) => height >= y));
  const [y0, r0] = LOTTE[above - 1], [y1, r1] = LOTTE[above];
  return THREE.MathUtils.mapLinear(y, y0, y1, r0, r1);
}

/** 롯데월드타워: 끝이 둘로 갈라진다 */
export function buildLotteTower(): LandmarkShape {
  const p = new Parts(), lamps = new Parts();
  p.add(new THREE.LatheGeometry(LOTTE.map(([y, radius]) => new THREE.Vector2(radius, y)), 20), "#a9c6da");
  for (let y = 1; y < 38; y += 1.3) p.cone([y, y + 0.16], lotteRadius(y) + 0.05, lotteRadius(y) + 0.04, "#dcebf4", 20);
  for (const side of [-1, 1]) {
    p.beam([side * 1.65, 39, 0], [side * 0.75, 44.5, 0], 0.55, "#c6dbe8", 0.12);
    lamps.beam([side * 1.75, 39, 0.5], [side * 0.8, 44.6, 0.2], 0.2, "#fff3cf", 0.12);
  }
  p.box([-15, -6], [0, 6], [-4, 5], "#cfd6da").box([6, 14], [0, 7.5], [-4, 5], "#c3ccd2");
  for (let i = 0; i < 80; i++) {
    const y = 1.6 + Math.floor(hash(i, 120) * 27) * 1.3, radius = lotteRadius(y) + 0.08, turn = (hash(i, 121) - 0.5) * 2.5;
    const x = Math.sin(turn) * radius, z = Math.cos(turn) * radius;
    lamps.box([x - 0.28, x + 0.28], [y, y + 0.6], [z, z + 0.1], lampAt(i));
  }
  return { body: bake(p.build()), glow: lamps.build() };
}

/** 이어 붙이는 다리 하나의 길이 */
export const BRIDGE_LENGTH = 420;

/** 다리의 상판, 교각, 가로등. 한가운데 `open` 안에는 교각을 두지 않는다 */
function buildDeck(p: Parts, lamps: Parts, girder: string, open: number) {
  const whole: Span = [-BRIDGE_LENGTH / 2, BRIDGE_LENGTH / 2];
  p.box(whole, [5.2, 5.9], [-2.4, 2.4], "#cfd5d9").box(whole, [4.2, 5.2], [-1.8, 1.8], girder).box(whole, [6.5, 6.62], [2.3, 2.4], "#e9edef");
  for (let x = -200; x <= 200; x += 20) {
    if (Math.abs(x) <= open) continue;
    p.box([x - 0.9, x + 0.9], [-0.7, 4.2], [-1.5, 1.5], "#b4babd").box([x - 1.6, x + 1.6], [-0.7, 0.3], [-2.2, 2.2], "#a5abae");
  }
  for (let x = whole[0]; x < whole[1]; x += 14) {
    p.pole(x, [5.9, 9], 2, 0.08, "#8e979d");
    lamps.ball([x, 9.1, 2], 0.34, "#ffe2a6");
  }
}

/** 서강대교: 붉은 아치 */
export function buildSeogangBridge(): LandmarkShape {
  const p = new Parts(), lamps = new Parts();
  const red = "#d5493a", span = 34, pieces = 22;
  const height = (x: number) => 5.6 + 12.4 * (1 - (x / span) ** 2);
  /** 두 아치는 위로 갈수록 가까워진다 */
  const at = (x: number, z: number) => [x, height(x), z * (1 - (0.32 * (height(x) - 5.6)) / 12.4)] as const;
  buildDeck(p, lamps, "#a8b1b8", span);
  for (const x of [-span, span]) p.box([x - 1.3, x + 1.3], [-0.7, 4.2], [-2.2, 2.2], "#b4babd");
  for (const z of [-2, 2]) {
    for (let i = 0; i < pieces; i++) {
      const from = -span + (i * span * 2) / pieces;
      p.beam(at(from, z), at(from + (span * 2) / pieces, z), 0.52, red);
    }
    for (let x = -30.6; x <= 30.7; x += 3.4) {
      for (const slant of [-1.4, 1.4]) if (height(x + slant) > 7) p.beam([x, 5.9, z], at(x + slant, z), 0.07, "#e58d80");
    }
  }
  for (let i = -5; i <= 5; i++) p.beam(at(i * 4.4, -2), at(i * 4.4, 2), 0.24, red);
  for (let x = -33; x <= 33.1; x += 2.2) lamps.ball([x, height(x) + 0.5, 1.6], 0.22, "#ff9a7c");
  return { body: bake(p.build()), glow: lamps.build() };
}

/** 올림픽대교: 네 기둥이 모이는 주탑과 양쪽으로 펼친 케이블 */
export function buildOlympicBridge(): LandmarkShape {
  const p = new Parts(), lamps = new Parts();
  buildDeck(p, lamps, "#b9bfc2", 50);
  for (const x of [-3.6, 3.6]) for (const z of [-3.4, 3.4]) p.beam([x, -0.7, z], [x * 0.16, 25, z * 0.16], 0.72, "#e4e1d9", 0.5);
  p.box([-1, 1], [24.4, 26], [-1, 1], "#e4e1d9").cone([26, 27.2], 0.7, 1.5, "#c9a35a").cone([27.2, 29.6], 0.9, 0.05, "#f0b04a");
  lamps.cone([27.2, 29.8], 1, 0.06, "#ffcf7a");
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 11; i++) {
      for (const z of [-2.1, 2.1]) p.beam([side * (5 + i * 4.1), 5.9, z], [side * 0.4, 13.4 + i * 0.95, z * 0.2], 0.075, "#f1d58a");
    }
  }
  return { body: bake(p.build()), glow: lamps.build() };
}

/** 유람선. 원점은 물 위다 */
export function buildFerry(): LandmarkShape {
  const p = new Parts(), lamps = new Parts();
  p.box([-7, 6], [0.2, 1.7], [-1.7, 1.7], "#f6f6f3", 0.5).box([-7.2, 6.4], [0.9, 1.15], [-1.75, 1.75], "#2f6fb0");
  p.box([-5.6, 4], [1.7, 3.1], [-1.4, 1.4], "#ffffff").box([-5.2, 3.6], [2.05, 2.75], [-1.45, 1.45], "#5f87a6");
  p.box([-4.6, 2], [3.1, 4.2], [-1.2, 1.2], "#ffffff").box([-4.2, 1.6], [3.35, 3.95], [-1.25, 1.25], "#5f87a6");
  p.box([-5, 2.6], [4.2, 4.35], [-1.5, 1.5], "#e4574a").pole(2.4, [4.3, 6.4], 0, 0.06, "#8e979d");
  for (let i = 0; i < 9; i++) {
    const window = -4.9 + i * 0.95, bulb = -5 + i * 0.85;
    lamps.box([window, window + 0.6], [2.1, 2.7], [1.46, 1.5], "#ffe0a0").box([bulb, bulb + 0.15], [4.4, 4.55], [1.45, 1.55], lampAt(i));
  }
  return { body: bake(p.build()), glow: lamps.build() };
}

/** 오리배 네 척 */
export function buildDuckBoats(): THREE.BufferGeometry {
  const p = new Parts();
  for (const [x, z] of [[0, 0], [7, -5], [-9, -3], [15, 2]]) {
    p.add(new THREE.SphereGeometry(0.95, 14, 10).scale(1.35, 0.6, 0.85).translate(x, 0.6, z), "#ffffff");
    p.beam([x + 0.85, 0.7, z], [x + 1.15, 1.9, z], 0.2, "#ffffff");
    p.add(new THREE.SphereGeometry(0.36, 12, 8).translate(x + 1.2, 2.05, z), "#ffffff");
    p.add(new THREE.ConeGeometry(0.15, 0.4, 8).rotateZ(-Math.PI / 2).translate(x + 1.68, 2, z), "#f0a03a");
    p.ball([x + 1.34, 2.14, z + 0.3], 0.06, "#222222");
    p.box([x - 0.75, x + 0.35], [1.75, 1.88], [z - 0.7, z + 0.7], "#e4574a");
    for (const pole of [x - 0.65, x + 0.25]) p.pole(pole, [0.8, 1.8], z + 0.55, 0.04, "#999999");
  }
  return bake(p.build());
}
