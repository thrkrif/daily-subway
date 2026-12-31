import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Span = readonly [number, number];
export type Vector = readonly [number, number, number];
/** 색. 객차 안의 도형은 비치는 정도(0~1, 0.7 부터는 금속)도 준다 */
export type Paint = string | { readonly color: string; readonly gloss: number };
/** 둥근 구멍 */
export type Hole = { x: Span; y: Span; radius: number };

/** 도형을 모아 하나로 합친다. 합치지 않으면 도형마다 따로 그려 느려진다(ARCHITECTURE 4.5). */
export function merge(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geometries.map((g) => (g.index ? g.toNonIndexed() : g)));
  geometries.forEach((g) => g.dispose());
  return merged;
}

/**
 * 합친 도형을 길이 방향으로 `width` 마다 나눈다. 객차는 길어서, 나눠 두면 화면 밖의 조각을 그리지 않는다.
 * 삼각형은 자르지 않고 가운데가 있는 조각에 넣는다.
 */
export function splitAlongX(geometry: THREE.BufferGeometry, width: number): THREE.BufferGeometry[] {
  const { position } = geometry.attributes;
  const pieces = new Map<number, number[]>();
  for (let i = 0; i < position.count; i += 3) {
    const piece = Math.floor((position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3 / width);
    const corners = pieces.get(piece);
    if (corners) corners.push(i, i + 1, i + 2);
    else pieces.set(piece, [i, i + 1, i + 2]);
  }
  const split = [...pieces.values()].map((corners) => {
    const part = new THREE.BufferGeometry();
    for (const [name, { array, itemSize }] of Object.entries(geometry.attributes)) {
      const values = new Float32Array(corners.length * itemSize);
      corners.forEach((from, to) => {
        for (let k = 0; k < itemSize; k++) values[to * itemSize + k] = array[from * itemSize + k];
      });
      part.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
    }
    return part;
  });
  geometry.dispose();
  return split;
}

/** 이보다 작게 깎은 모서리는 둥근 정도가 보이지 않아 한 번만 꺾는다 */
const SMALL_RADIUS = 0.04;

const made = new Map<string, THREE.BufferGeometry>();

/** 만드는 데 오래 걸리는 도형을 크기마다 한 번만 만들고 베껴 준다. 객차에는 똑같은 방석과 창틀이 많다 */
function copyOf(name: string, sizes: readonly number[], make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const key = [name, ...sizes.map((size) => size.toFixed(4))].join();
  let original = made.get(key);
  if (!original) {
    // 도형의 원래 클래스로 베끼면 처음부터 다시 계산한다
    original = new THREE.BufferGeometry().copy(make());
    made.set(key, original);
  }
  return original.clone();
}

/** 원점에 놓인, 모서리가 둥근 상자 */
export function roundedBox(w: number, h: number, d: number, radius: number): THREE.BufferGeometry {
  const r = Math.min(radius, w / 2.01, h / 2.01, d / 2.01);
  return copyOf("box", [w, h, d, r], () => new RoundedBoxGeometry(w, h, d, radius < SMALL_RADIUS ? 1 : 2, r));
}

/** 색이 다른 도형을 한 번에 그리려고 색을 꼭짓점에 넣어 모은다. */
export class Parts {
  private readonly list: THREE.BufferGeometry[] = [];
  private readonly glosses: number[] = [];

  add(geometry: THREE.BufferGeometry, paint: Paint): this {
    const { color, gloss } = typeof paint === "string" ? { color: paint, gloss: 0 } : paint;
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const count = g.attributes.position.count;
    const rgb = new THREE.Color(color).toArray();
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < colors.length; i++) colors[i] = rgb[i % 3];
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    this.list.push(g);
    this.glosses.push(gloss);
    return this;
  }

  /** 마주 보는 두 꼭짓점으로 상자를 놓는다. 축마다 어느 쪽을 먼저 써도 된다 */
  box([x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, color: Paint, radius = 0): this {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const g = radius ? roundedBox(w, h, d, radius) : new THREE.BoxGeometry(w, h, d);
    return this.add(g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color);
  }

  /** 옆에서 본 모양을 길이 방향으로 늘인다. 모양의 점은 [z, y] */
  prism([x0, x1]: Span, profile: readonly Span[], color: Paint): this {
    const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(-z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
    return this.add(g.rotateY(Math.PI / 2).translate(x0, 0, 0), color);
  }

  /** 둥근 구멍이 뚫린 판. `radius` 는 판의 바깥 모서리 */
  frame([x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, hole: Hole, color: Paint, radius = 0): this {
    const outer = [0, x1 - x0, y0, y1] as const, inner = [hole.x[0] - x0, hole.x[1] - x0, ...hole.y] as const;
    const depth = Math.abs(z1 - z0);
    const g = copyOf("frame", [...outer, radius, ...inner, hole.radius, depth], () => {
      const shape = roundedRect(new THREE.Shape(), outer, radius);
      shape.holes.push(roundedRect(new THREE.Path(), inner, hole.radius));
      return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 });
    });
    return this.add(g.translate(x0, 0, Math.min(z0, z1)), color);
  }

  pole(x: number, [y0, y1]: Span, z: number, radius: number, color: Paint): this {
    return this.add(new THREE.CylinderGeometry(radius, radius, y1 - y0, 10).translate(x, (y0 + y1) / 2, z), color);
  }

  /** 두 점을 잇는 막대 */
  beam(from: Vector, to: Vector, radius: number, color: Paint, endRadius = radius): this {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const way = end.clone().sub(start);
    const g = new THREE.CylinderGeometry(endRadius, radius, way.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
    const { x, y, z } = start.add(end).multiplyScalar(0.5);
    return this.add(g.translate(x, y, z), color);
  }

  /** 아래와 위의 굵기가 다른 원기둥. 원점에 세운다 */
  cone([y0, y1]: Span, bottom: number, top: number, color: Paint, sides = 18): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, y1 - y0, sides).translate(0, (y0 + y1) / 2, 0), color);
  }

  ball([x, y, z]: Vector, radius: number, color: Paint): this {
    return this.add(new THREE.SphereGeometry(radius, 8, 6).translate(x, y, z), color);
  }

  /** 비치는 도형이 하나라도 있으면 비치는 정도도 꼭짓점에 넣는다 */
  build(): THREE.BufferGeometry {
    if (this.glosses.some((gloss) => gloss > 0)) {
      this.list.forEach((g, i) => {
        g.setAttribute("gloss", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(this.glosses[i]), 1));
      });
    }
    return merge(this.list);
  }
}

function roundedRect<T extends THREE.Path>(path: T, [x0, x1, y0, y1]: readonly [number, number, number, number], r: number): T {
  path.moveTo(x0 + r, y0).lineTo(x1 - r, y0).quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r).quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1).quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r).quadraticCurveTo(x0, y0, x0 + r, y0);
  return path;
}
