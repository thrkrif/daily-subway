import * as THREE from "three";
import { CAR_TILES, DOORS, HALF_WIDTH, SIDES, toWorldX } from "./layout";
import { merge } from "./parts";
import { benches } from "./seatGeometry";

/** 부드러운 그림자의 색. 꼭짓점마다 진하기가 다르다 */
export const createSoftShadowMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });

const INK = new THREE.Color("#1d1a22").toArray();

function withInk(geometry: THREE.BufferGeometry, strength: (x: number, z: number) => number) {
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) colors.set([...INK, strength(position.getX(i), position.getZ(i))], i * 4);
  return geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
}

type Stop = readonly [at: number, strength: number];

/** 길이(x)와 폭(z)의 마디마다 진하기를 정한 바닥 조각 */
function patch(xs: readonly Stop[], zs: readonly Stop[], y: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const strengths = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const [x, across] = xs[i % xs.length], [z, along] = zs[Math.floor(i / xs.length)];
    position.setXYZ(i, x, y, z);
    strengths.set(`${Math.fround(x)},${Math.fround(z)}`, across * along);
  }
  return withInk(geometry, (x, z) => strengths.get(`${x},${z}`) ?? 0);
}

/** 의자 밑과 문 앞의 바닥에 지는 그늘 */
export function buildFloorShadows() {
  const strips: THREE.BufferGeometry[] = [];
  const depth = (side: number, stops: readonly Stop[]): Stop[] => {
    // 폭 방향 차례가 뒤집히면 조각이 아래를 본다
    const placed = stops.map(([d, strength]): Stop => [side * (HALF_WIDTH - d), strength]);
    return side < 0 ? placed : placed.reverse();
  };
  for (const side of SIDES) {
    for (const { a, b } of benches) {
      const across: Stop[] = [[a - 0.14, 0], [a + 0.1, 1], [b - 0.1, 1], [b + 0.14, 0]];
      strips.push(patch(across, depth(side, [[0.2, 0.62], [0.5, 0.5], [0.68, 0.2], [1.05, 0]]), 0.009));
    }
    for (const car of CAR_TILES) {
      for (const door of DOORS) {
        const across: Stop[] = [[toWorldX(car + door), 1], [toWorldX(car + door + 2), 1]];
        strips.push(patch(across, depth(side, [[0, 0.32], [0.12, 0.16], [0.36, 0]]), 0.021));
      }
    }
  }
  return merge(strips);
}

/** 승객이 선 바닥이나 앉은 방석에 지는 그림자 */
export const buildContactShadow = () => {
  const radius = 0.31;
  const disc = new THREE.RingGeometry(0.001, radius, 20, 4).rotateX(-Math.PI / 2);
  return withInk(disc, (x, z) => 0.52 * (1 - Math.min(1, Math.hypot(x, z) / radius)) ** 1.4);
};
