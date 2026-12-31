import * as THREE from "three";
import { CAR_TILES, DOORS, HALF_LENGTH, TILE, toWorldX } from "../layout";
import { Parts } from "../parts";
import { createSign, SIGN_FONT } from "../sign";

/** 우리 두 칸과 앞뒤 칸까지 이어진다 */
const HALF = HALF_LENGTH + 24;
const CAR_SPACING = CAR_TILES[1] - CAR_TILES[0];
const COLOR = { floor: "#dcd8d0", edge: "#edc443", wall: "#d3dbe0", line: "#2fa85a", pillar: "#b9b4aa", glassFrame: "#8b949b", frame: "#707a82" };

const doorCenters = [-CAR_SPACING, ...CAR_TILES, CAR_TILES[1] + CAR_SPACING].flatMap((car) => DOORS.map((door) => toWorldX(car + door + 1)));

function buildPlatform(): THREE.BufferGeometry {
  const p = new Parts();
  p.box([-HALF, HALF], [-1, -0.02], [-8.4, -2.24], COLOR.floor).box([-HALF, HALF], [-0.02, 0], [-3.35, -3.05], COLOR.edge);
  p.box([-HALF, HALF], [-0.02, 2.2], [-8.6, -8.4], COLOR.wall).box([-HALF, HALF], [0.75, 0.95], [-8.39, -8.36], COLOR.line);
  for (let x = -40; x <= 40; x += 8) p.box([x - 0.14, x + 0.14], [0, 3.7], [-5.6, -5.3], COLOR.pillar);

  // 스크린도어 사이의 벽
  let from = -HALF;
  const wallTo = (to: number) => {
    p.box([from, to], [0, 0.5], [-2.52, -2.44], COLOR.glassFrame).box([from, to], [2.02, 2.24], [-2.54, -2.42], COLOR.frame);
    for (const x of [from, to - 0.05]) p.box([x, x + 0.05], [0, 2.02], [-2.53, -2.43], COLOR.frame);
  };
  for (const x of doorCenters) {
    wallTo(x - TILE);
    p.box([x - TILE, x + TILE], [2.02, 2.24], [-2.54, -2.42], COLOR.line);
    from = x + TILE;
  }
  wallTo(HALF);
  return p.build();
}

/** 스크린도어의 왼쪽 짝들이나 오른쪽 짝들 */
function buildScreenDoors(half: 0 | 1): THREE.BufferGeometry {
  const p = new Parts();
  for (const x of doorCenters) {
    const left = half ? x : x - TILE, right = left + TILE;
    p.box([left, right], [0, 0.12], [-2.5, -2.46], COLOR.frame).box([left, right], [1.92, 2.02], [-2.5, -2.46], COLOR.frame);
    p.box([left, left + 0.05], [0.12, 1.92], [-2.5, -2.46], COLOR.frame).box([right - 0.05, right], [0.12, 1.92], [-2.5, -2.46], COLOR.frame);
  }
  return p.build();
}

/** 역 이름판에 적을 이름 */
export type StationNames = { previous: string; name: string; next: string };

/** 역 승강장 하나 */
function createPlatform(lit: THREE.Material, shapes: { base: THREE.BufferGeometry; doors: THREE.BufferGeometry[]; board: THREE.BufferGeometry }) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(shapes.base, lit));
  const doors = shapes.doors.map((geometry) => new THREE.Mesh(geometry, lit));
  group.add(...doors);
  const board = createSign(1024, 240, (g, { previous, name, next }: StationNames) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 1024, 240);
    g.fillStyle = COLOR.line;
    g.fillRect(0, 166, 1024, 74);
    g.fillStyle = "#12161c";
    g.font = `800 104px ${SIGN_FONT}`;
    g.textAlign = "center";
    g.fillText(name, 512, 90, 944);
    g.fillStyle = "#fff";
    g.font = `600 42px ${SIGN_FONT}`;
    g.textAlign = "left";
    g.fillText(previous, 40, 204, 380);
    g.textAlign = "right";
    g.fillText(`${next}  ▶`, 984, 204, 420);
  });
  for (let i = -5; i <= 5; i++) {
    const mesh = new THREE.Mesh(shapes.board, board.material);
    mesh.position.set(i * 8 + 0.4, 3.3, -5.2);
    group.add(mesh);
  }
  return { group, doors, board };
}

/** 지금 떠난 역과 다음 역. 둘만 만들어 돌려 쓴다 */
export function createPlatforms(lit: THREE.Material, stations: readonly string[]) {
  const shapes = { base: buildPlatform(), doors: [buildScreenDoors(0), buildScreenDoors(1)], board: new THREE.PlaneGeometry(4.1, 0.96) };
  const nameAt = (index: number) => stations[(index + stations.length) % stations.length];
  const platforms = [0, 1].map(() => ({ ...createPlatform(lit, shapes), station: null as number | null }));
  const group = new THREE.Group();
  group.add(...platforms.map((platform) => platform.group));

  return {
    group,
    /** `distanceTo` 는 열차에서 그 역까지의 거리, `opened` 는 다음 역의 문이 열린 거리 */
    update(nextStation: number, distanceTo: (station: number) => number, opened: number) {
      platforms.forEach((platform, i) => {
        const station = (nextStation - 1 + i + stations.length) % stations.length;
        const x = distanceTo(station);
        platform.group.position.x = x;
        platform.group.visible = Math.abs(x) < HALF + 90;
        platform.doors.forEach((door, half) => (door.position.x = (i ? opened : 0) * (half ? 1 : -1)));
        if (platform.station === station) return;
        platform.station = station;
        platform.board.paint({ previous: nameAt(station - 1), name: nameAt(station), next: nameAt(station + 1) });
      });
    },
    /** 글꼴을 받은 뒤 이름판을 다시 그린다 */
    repaint() {
      platforms.forEach((platform) => (platform.station = null));
    },
  };
}
