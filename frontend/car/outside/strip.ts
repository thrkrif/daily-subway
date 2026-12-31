import * as THREE from "three";
import { createSlots } from "./slots";

export type Placement = { x: number; y: number; z: number; scale: readonly [number, number, number]; color?: THREE.Color };

export type StripOptions = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  gap: number;
  /** 열차 앞뒤로 보이는 거리 */
  range: number;
  /** 열차가 간 거리에 견주어 지나가는 비율. 멀리 있는 것은 천천히 지나간다 */
  share?: number;
  /** 그 칸에 놓을 것. `track` 은 칸의 선로 위 위치다. 비우려면 null */
  place(index: number, track: number): Placement | null;
};

export type Strip = { mesh: THREE.InstancedMesh; move(track: number): void };

/** 같은 도형을 선로를 따라 되풀이해 놓는다. 자리는 새 칸이 들어올 때만 다시 계산하고, 평소에는 통째로 민다 */
export function createStrip(loopLength: number, { geometry, material, gap, range, share = 1, place }: StripOptions): Strip {
  const slots = createSlots(loopLength * share, gap, range);
  const mesh = new THREE.InstancedMesh(geometry, material, slots.count);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let shown: number | null = null;

  function fill(first: number) {
    let count = 0;
    for (let i = 0; i < slots.count; i++) {
      const index = slots.indexOf(first + i);
      const placement = place(index, (index * slots.size) / share);
      if (!placement) continue;
      dummy.position.set(i * slots.size + placement.x, placement.y, placement.z);
      dummy.scale.set(...placement.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(count, dummy.matrix);
      if (placement.color) mesh.setColorAt(count, placement.color);
      count++;
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return {
    mesh,
    move(track) {
      const { first, offset } = slots.at(track * share);
      if (first !== shown) fill(first);
      shown = first;
      mesh.position.x = offset;
    },
  };
}
