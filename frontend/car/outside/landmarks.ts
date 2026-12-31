import * as THREE from "three";
import type { createFacades } from "./buildings";
import { landmarkAt, NAMSAN_GAP, NAMSAN_X, namsanShare, type Landmark } from "./landmark";
import { BRIDGE_LENGTH, build63, buildDuckBoats, buildFerry, buildLotteTower, buildNamsan, buildOlympicBridge, buildSeogangBridge, buildSeoulTower, buildYeouido, type LandmarkShape } from "./landmarkShapes";
import type { Phase } from "./phase";
import type { Railway } from "./railway";
import type { RideState } from "./ride";
import { WATER } from "./shapes";
import { LAND } from "./town";
import type { createCover } from "./cover";
import type { Palette } from "./weather";

/** `railway.rivers` 의 차례 */
const DANGSAN = 0, JAMSIL = 1;

/** 이름난 건물과 산, 다리, 배 */
export function createLandmarks(railway: Railway, materials: { structure: THREE.Material; glow: THREE.Material }, facades: ReturnType<typeof createFacades>, cover: ReturnType<typeof createCover>) {
  const outdoor = () => cover.apply(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const tower = outdoor(), hill = outdoor(), gold = outdoor();
  const placed: { mesh: THREE.InstancedMesh; landmark: Landmark; floats: boolean }[] = [];

  function add(geometry: THREE.BufferGeometry, material: THREE.Material, z: number, landmark: Landmark, floats = false) {
    const mesh = new THREE.InstancedMesh(geometry, material, 3);
    [0, -1, 1].forEach((n, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(n * landmark.gap, 0, 0)));
    mesh.position.set(0, floats ? WATER : LAND, z);
    mesh.frustumCulled = false;
    placed.push({ mesh, landmark, floats });
  }
  const addLit = ({ body, glow }: LandmarkShape, material: THREE.Material, z: number, landmark: Landmark, floats = false) => {
    add(body, material, z, landmark, floats);
    add(glow, materials.glow, z, landmark, floats);
  };

  const skyline = { share: 0.13, gap: 400 };
  add(build63(), gold, -152, { ...skyline, river: DANGSAN, x: -26, reach: 1500 });
  addLit(buildYeouido(), tower, -152, { ...skyline, river: DANGSAN, x: 0, reach: 1500 });
  addLit(buildLotteTower(), tower, -156, { ...skyline, river: JAMSIL, x: -30, reach: 1700 });

  const namsan: Landmark = { river: null, x: NAMSAN_X, share: namsanShare(railway), reach: Infinity, gap: NAMSAN_GAP };
  add(buildNamsan(), hill, -232, namsan);
  addLit(buildSeoulTower(), tower, -231, namsan);

  const bridge = { share: 0.2, reach: 1050, gap: BRIDGE_LENGTH, endless: true };
  addLit(buildSeogangBridge(), materials.structure, -98, { ...bridge, river: DANGSAN, x: -38 });
  addLit(buildOlympicBridge(), materials.structure, -98, { ...bridge, river: JAMSIL, x: 18 });

  const ferry = buildFerry(), ducks = buildDuckBoats();
  for (const { river, ferryX, ducksX } of [{ river: DANGSAN, ferryX: 14, ducksX: -30 }, { river: JAMSIL, ferryX: 30, ducksX: -24 }]) {
    addLit(ferry, tower, -64, { river, x: ferryX, share: 0.26, reach: 900, gap: 300 }, true);
    add(ducks, tower, -44, { river, x: ducksX, share: 0.36, reach: 900, gap: 260 }, true);
  }

  return {
    meshes: placed.map(({ mesh }) => mesh),
    setPhase(phase: Phase, palette: Palette) {
      tower.color.set(palette.landmark);
      hill.color.set(palette.hill);
      gold.needsUpdate = gold.map === null;
      gold.map = facades.gold(phase);
    },
    move(ride: RideState, time: number) {
      for (const { mesh, landmark, floats } of placed) {
        const { x, visible, copies } = landmarkAt(landmark, ride, railway);
        mesh.position.x = x;
        mesh.visible = visible;
        mesh.count = copies;
        // 물결에 천천히 오르내린다
        if (floats) mesh.position.y = WATER + Math.sin(time * 1.1 + landmark.x) * 0.12;
      }
    },
  };
}
