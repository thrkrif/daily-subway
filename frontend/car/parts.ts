import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Span = readonly [number, number];
export type Vector = readonly [number, number, number];

/** 도형을 모아 하나로 합친다. 합치지 않으면 도형마다 따로 그려 느려진다(ARCHITECTURE 4.5). */
export function merge(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geometries.map((g) => (g.index ? g.toNonIndexed() : g)));
  geometries.forEach((g) => g.dispose());
  return merged;
}

/** 색이 다른 도형을 한 번에 그리려고 색을 꼭짓점에 넣어 모은다. */
export class Parts {
  private readonly list: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: string): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const count = g.attributes.position.count;
    const rgb = new THREE.Color(color).toArray();
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set(rgb, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    this.list.push(g);
    return this;
  }

  /** 마주 보는 두 꼭짓점으로 상자를 놓는다. 축마다 어느 쪽을 먼저 써도 된다 */
  box([x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, color: string, radius = 0): this {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const g = radius
      ? new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.01, h / 2.01, d / 2.01))
      : new THREE.BoxGeometry(w, h, d);
    return this.add(g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color);
  }

  pole(x: number, [y0, y1]: Span, z: number, radius: number, color: string): this {
    return this.add(new THREE.CylinderGeometry(radius, radius, y1 - y0, 10).translate(x, (y0 + y1) / 2, z), color);
  }

  /** 두 점을 잇는 막대 */
  beam(from: Vector, to: Vector, radius: number, color: string, endRadius = radius): this {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const way = end.clone().sub(start);
    const g = new THREE.CylinderGeometry(endRadius, radius, way.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
    const { x, y, z } = start.add(end).multiplyScalar(0.5);
    return this.add(g.translate(x, y, z), color);
  }

  /** 아래와 위의 굵기가 다른 원기둥. 원점에 세운다 */
  cone([y0, y1]: Span, bottom: number, top: number, color: string, sides = 18): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, y1 - y0, sides).translate(0, (y0 + y1) / 2, 0), color);
  }

  ball([x, y, z]: Vector, radius: number, color: string): this {
    return this.add(new THREE.SphereGeometry(radius, 8, 6).translate(x, y, z), color);
  }

  build(): THREE.BufferGeometry {
    return merge(this.list);
  }
}
