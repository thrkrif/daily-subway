import * as THREE from "three";
import { Parts } from "../parts";
import { KINDS, LAND } from "./town";

/** 강물의 높이 */
export const WATER = LAND - 0.7;

/** 바깥 풍경은 조명을 받지 않는다. 면의 방향에 따른 밝기를 색에 미리 넣는다 */
export function bake(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const { normal } = geometry.attributes;
  const color = geometry.attributes.color ?? new THREE.BufferAttribute(new Float32Array(normal.count * 3).fill(1), 3);
  geometry.setAttribute("color", color);
  for (let i = 0; i < normal.count; i++) {
    const light = 0.84 + 0.16 * Math.abs(normal.getZ(i)) + 0.12 * Math.max(0, normal.getY(i));
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
  }
  return geometry;
}

const ROOFS = ["#a9c4ab", "#c4ccd2", "#9fbfa6"];

/** 높이와 폭이 1인 건물. 옥상 색은 종류마다 다르고 아래로 갈수록 조금 어둡다 */
export function buildBlocks(): THREE.BufferGeometry[] {
  return KINDS.map((kind) => {
    const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
    const { normal, position } = geometry.attributes;
    const color = bake(geometry).attributes.color;
    const roof = new THREE.Color(ROOFS[kind]);
    for (let i = 0; i < position.count; i++) {
      if (normal.getY(i) > 0.5) color.setXYZ(i, roof.r, roof.g, roof.b);
      else if (position.getY(i) < 0.5) color.setXYZ(i, color.getX(i) * 0.72, color.getY(i) * 0.74, color.getZ(i) * 0.8);
    }
    return geometry;
  });
}

const LEAVES = [
  { at: [0, 3.6, 0], radius: 1.5, color: "#ffffff" },
  { at: [-0.95, 3, 0.3], radius: 1.05, color: "#e9efe2" },
  { at: [0.95, 3.1, -0.2], radius: 1.1, color: "#f0f4e8" },
  { at: [0.2, 4.6, 0.1], radius: 0.95, color: "#ffffff" },
] as const;

export function buildTree(): THREE.BufferGeometry {
  const p = new Parts().pole(0, [0, 2.4], 0, 0.16, "#7a6350");
  for (const { at: [x, y, z], radius, color } of LEAVES) p.add(new THREE.IcosahedronGeometry(radius, 1).translate(x, y, z), color);
  return bake(p.build());
}

/** 옥상의 옥탑방, 물탱크, 안테나 */
export function buildRooftop(): THREE.BufferGeometry {
  const p = new Parts();
  p.box([-1.1, 0.6], [0, 1.1], [-0.9, 0.9], "#e9e5dc").box([-1.2, 0.7], [1.1, 1.22], [-1, 1], "#b9c2bd");
  p.add(new THREE.CylinderGeometry(0.62, 0.62, 1, 12).translate(1.7, 0.75, 0.4), "#e7c65a");
  p.pole(1.3, [0, 0.3], 0.2, 0.06, "#777777").pole(2.1, [0, 0.3], 0.6, 0.06, "#777777").pole(-0.9, [1.1, 2.9], 0.5, 0.04, "#8b9298");
  return bake(p.build());
}

/** 강 건너 강변도로의 가로등 불빛 */
export const buildShoreLamp = () => new Parts().ball([0, 0, 0], 0.42, "#ffd98f").build();

/** 난간 기둥 한 개 */
export const buildRailPost = () => bake(new Parts().box([-0.05, 0.05], [0, 0.75], [-0.05, 0.05], "#7e8790").build());

/** 땅 한 칸. 한강에서는 놓지 않는다 */
export const buildLand = () => bake(new Parts().box([-0.5, 0.5], [-1, 0], [-150, 150], "#ffffff").build());

/** 객차가 달리는 고가 */
export function buildViaduct(): THREE.BufferGeometry {
  const p = new Parts().box([-300, 300], [-2.1, -1.6], [-4.6, 4.6], "#8d949b");
  for (const side of [-1, 1]) {
    p.box([-300, 300], [-0.9, -0.82], [side * 4.25, side * 4.35], "#7e8790");
    p.box([-300, 300], [-1.6, -1.54], [side * 0.95, side * 0.85], "#60666d");
  }
  return bake(p.build());
}

/** 강 건너편의 둔치 */
export function buildFarShore(): THREE.BufferGeometry {
  const p = new Parts();
  for (const side of [-1, 1]) {
    p.box([-500, 500], [WATER, LAND], [side * 151, side * 420], "#a9bf95");
    p.box([-500, 500], [LAND, LAND + 1.3], [side * 153.5, side * 155], "#c9ced0");
    p.box([-500, 500], [WATER, LAND - 0.35], [side * 149.5, side * 151], "#b9b3a6");
  }
  return bake(p.build());
}
