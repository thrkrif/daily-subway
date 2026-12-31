import * as THREE from "three";
import * as shape from "./carGeometry";
import { BENCHES, CAR_TILES, DOORS, HALF_WIDTH, SIDES, toWorldX, type Side } from "./layout";
import { createSign, SIGN_FONT } from "./sign";
import type { WallKey } from "./view";

const ADS = [
  { title: "내릴 때는", text: "근심, 걱정을 두고 내려요", background: "#1f7a3f", ink: "#fff" },
  { title: "오늘의 지하철", text: "초대 링크로 같은 칸에 타요", background: "#f3d36b", ink: "#23200f" },
  { title: "빈자리가 보이면", text: "앉아서 쉬었다 가요", background: "#2c4f86", ink: "#fff" },
];

/** 문이 다 열렸을 때 한 짝이 밀려난 거리 */
export const DOOR_TRAVEL = 0.66;

export type CarBody = {
  group: THREE.Group;
  /** 0 은 닫힘, 1 은 다 열림 */
  openDoors(amount: number): void;
  setGuide(text: string): void;
  /** 유리창이 뿌연 정도 */
  setGlass(opacity: number): void;
  /** `lean` 은 출발과 정차로 쏠린 각도, `wobble` 은 달릴 때의 떨림(0~1) */
  swingStraps(time: number, lean: number, wobble: number): void;
  hideWalls(hidden: Record<WallKey, boolean>): void;
  /** 글꼴을 받은 뒤 글자를 다시 그린다 */
  repaintSigns(): void;
};

/** @param film 유리창에 덧씌우는 빗방울과 성에 */
export function createCarBody(lit: THREE.Material, film: THREE.Material): CarBody {
  const group = new THREE.Group();
  const glass = new THREE.MeshBasicMaterial({ color: "#d9ecf7", transparent: true, opacity: 0.16, depthWrite: false });
  // 감춘 벽도 그림자는 남긴다. 그림자까지 없애면 객차 안이 바깥처럼 밝아진다
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

  const walls = {} as Record<WallKey, THREE.Group>;
  for (const key of ["near", "far", "left", "right", "top"] as const) {
    walls[key] = new THREE.Group();
    group.add(walls[key]);
  }
  const wallAt = (side: Side) => walls[side < 0 ? "far" : "near"];
  const solid = (geometry: THREE.BufferGeometry, parent: THREE.Object3D, castShadow = true) => {
    const mesh = new THREE.Mesh(geometry, lit);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  solid(shape.buildFloor(), group);
  solid(shape.buildSeats(), group);
  solid(shape.buildInnerEnds(), group);
  solid(shape.buildNeighbors(), group, false);
  solid(shape.buildOuterEnd(-1), walls.left);
  solid(shape.buildOuterEnd(1), walls.right);
  solid(shape.buildCeiling(), walls.top);
  walls.top.add(new THREE.Mesh(shape.buildLamps(), new THREE.MeshBasicMaterial({ vertexColors: true })));

  /** 유리와, 그 바로 바깥의 막 */
  const addGlass = (geometry: THREE.BufferGeometry, side: Side, parent: THREE.Object3D) => {
    const outer = new THREE.Mesh(geometry, film);
    outer.position.z = side * 0.012;
    outer.renderOrder = 3;
    parent.add(new THREE.Mesh(geometry, glass), outer);
  };

  const doors = SIDES.flatMap((side) => {
    solid(shape.buildSideWall(side), wallAt(side));
    addGlass(shape.buildSideGlass(side), side, wallAt(side));
    return ([0, 1] as const).map((half) => {
      const leaf = new THREE.Group();
      solid(shape.buildDoorLeaves(side, half), leaf);
      addGlass(shape.buildDoorGlass(side, half), side, leaf);
      wallAt(side).add(leaf);
      return { leaf, side, direction: half ? 1 : -1 };
    });
  });

  const led = createSign(640, 128, (g, text: string) => {
    g.fillStyle = "#14100a";
    g.fillRect(0, 0, 640, 128);
    g.fillStyle = "#f7a93a";
    g.font = `700 54px ${SIGN_FONT}`;
    g.textAlign = "center";
    g.fillText(text, 320, 67, 600);
  });
  const ads = ADS.map(({ title, text, background, ink }) =>
    createSign(768, 160, (g) => {
      g.fillStyle = background;
      g.fillRect(0, 0, 768, 160);
      g.fillStyle = ink;
      g.font = `800 52px ${SIGN_FONT}`;
      g.fillText(title, 34, 54);
      g.font = `500 38px ${SIGN_FONT}`;
      g.fillText(text, 34, 112);
    }),
  );
  for (const side of SIDES) {
    const hang = (width: number, height: number, material: THREE.Material, x: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      mesh.position.set(x, 2.22, side * (HALF_WIDTH - 0.014));
      if (side > 0) mesh.rotation.y = Math.PI;
      wallAt(side).add(mesh);
    };
    for (const car of CAR_TILES) {
      DOORS.forEach((door) => hang(1.36, 0.272, led.material, toWorldX(car + door + 1)));
      BENCHES.forEach(({ tile, width, priority }, i) => {
        if (!priority) hang(2.3, 0.44, ads[(i + (side > 0 ? 1 : 0)) % ads.length].material, toWorldX(car + tile + width / 2));
      });
    }
  }

  const strapXs = CAR_TILES.flatMap((car) =>
    BENCHES.flatMap(({ tile, width }) => Array.from({ length: width }, (_, i) => toWorldX(car + tile + i + 0.5))),
  );
  const strapGeometry = shape.buildStrap();
  const straps = SIDES.map((side) => {
    const mesh = new THREE.InstancedMesh(strapGeometry, lit, strapXs.length);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    wallAt(side).add(mesh);
    return { mesh, z: side * 1.155 };
  });

  const dummy = new THREE.Object3D();
  let guide = "";
  let hiddenNow = "";
  return {
    group,
    openDoors(amount) {
      // 내리는 문은 먼 쪽(왼쪽)이고 가까운 쪽은 열지 않는다
      for (const { leaf, side, direction } of doors) if (side < 0) leaf.position.x = direction * amount * DOOR_TRAVEL;
    },
    setGuide(text) {
      if (text === guide) return;
      guide = text;
      led.paint(text);
    },
    setGlass(opacity) {
      glass.opacity = opacity;
    },
    swingStraps(time, lean, wobble) {
      for (const { mesh, z } of straps) {
        strapXs.forEach((x, i) => {
          dummy.position.set(x, 2.09, z);
          dummy.rotation.x = Math.sin(time * 2.3 + i * 0.7) * 0.05 * wobble;
          dummy.rotation.z = lean + Math.sin(time * 1.9 + i * 0.4) * 0.05 * wobble;
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    hideWalls(hidden) {
      const key = JSON.stringify(hidden);
      if (key === hiddenNow) return;
      hiddenNow = key;
      for (const [name, wall] of Object.entries(walls) as [WallKey, THREE.Group][]) {
        wall.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          object.userData.material ??= object.material;
          if (object.castShadow) object.material = hidden[name] ? shadowOnly : object.userData.material;
          else object.visible = !hidden[name];
        });
      }
    },
    repaintSigns() {
      ads.forEach((ad) => ad.paint());
      led.paint(guide);
    },
  };
}
