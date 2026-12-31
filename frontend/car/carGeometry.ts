import * as THREE from "three";
import { BENCHES, CAR_TILES, CEILING, DOORS, GANGWAY, HALF_LENGTH, HALF_WIDTH, POLE_Z, SIDES, TILE, toWorldX, type Side } from "./layout";
import { merge, Parts, type Span } from "./parts";

const COLOR = {
  floor: "#cfcac1", lane: "#dedad3", doorZone: "#e8cf83", wall: "#e9ebee", edge: "#a4a9b0", dark: "#4e545c", ceiling: "#f1f2f3",
  seat: "#4478b4", cushion: "#5d92cf", prioritySeat: "#c0605a", priorityCushion: "#d67d75", seatBase: "#8b9199",
  pole: "#c3c8cd", door: "#b4bac0", stripe: "#2fa85a", body: "#d3d8dc", frame: "#2f343a", bellows: "#59606a", wheel: "#3a3f45",
};

/** 벽에서 안쪽(-)이나 바깥쪽(+)으로 잰 폭 방향 자리 */
const fromWall = (side: Side) => (distance: number) => side * (HALF_WIDTH + distance);

export function buildFloor() {
  const p = new Parts();
  for (const car of CAR_TILES) {
    const inside: Span = [toWorldX(car + 1), toWorldX(car + 28)];
    const shell: Span = [inside[0] - 0.2, inside[1] + 0.2];
    p.box(inside, [-0.12, 0], [-HALF_WIDTH, HALF_WIDTH], COLOR.floor).box(inside, [0, 0.004], [-0.5, 0.5], COLOR.lane);
    p.box(inside, [-0.95, -0.12], [-HALF_WIDTH + 0.2, HALF_WIDTH - 0.2], COLOR.dark);
    for (const side of SIDES) {
      const z = fromWall(side);
      for (const door of DOORS) {
        p.box([toWorldX(car + door) - 0.08, toWorldX(car + door + 2) + 0.08], [0, 0.006], [side * 1.52, z(0)], COLOR.doorZone);
      }
      p.box(shell, [-0.95, 0.02], [z(0), z(0.14)], COLOR.body).box(shell, [-0.32, -0.14], [z(0.13), z(0.16)], COLOR.stripe);
    }
    for (const x of [-7.4, -5.6, 5.6, 7.4]) {
      for (const z of [-1.2, 1.2]) {
        const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 20).rotateX(Math.PI / 2);
        p.add(wheel.translate(toWorldX(car + 14.5) + x, -1.12, z), COLOR.wheel);
      }
    }
  }
  return p.box([GANGWAY.from, GANGWAY.to], [-0.12, 0.002], [-0.62, 0.62], COLOR.edge).build();
}

export function buildSeats() {
  const p = new Parts();
  for (const car of CAR_TILES) {
    for (const side of SIDES) {
      const z = fromWall(side);
      for (const { tile, width, priority } of BENCHES) {
        p.box([toWorldX(car + tile) + 0.03, toWorldX(car + tile + width) - 0.03], [0.02, 0.26], [z(-0.46), z(0)], COLOR.seatBase);
        for (let i = 0; i < width; i++) {
          const x: Span = [toWorldX(car + tile + i) + 0.025, toWorldX(car + tile + i + 1) - 0.025];
          p.box(x, [0.25, 0.38], [z(-0.56), z(-0.02)], priority ? COLOR.priorityCushion : COLOR.cushion, 0.05);
        }
      }
    }
  }
  return p.build();
}

export function buildSideWall(side: Side) {
  const p = new Parts();
  const z = fromWall(side);
  const thick: Span = [z(0), z(0.12)];
  const trim: Span = [z(-0.03), z(0.13)];
  for (const car of CAR_TILES) {
    for (const { tile, width, priority } of BENCHES) {
      const a = toWorldX(car + tile), b = toWorldX(car + tile + width);
      p.box([a, b], [0.02, 0.92], thick, COLOR.wall).box([a, b], [1.82, CEILING], thick, COLOR.wall);
      p.box([a, a + 0.12], [0.92, 1.82], thick, COLOR.wall).box([b - 0.12, b], [0.92, 1.82], thick, COLOR.wall);
      p.box([a + 0.08, b - 0.08], [0.88, 0.94], trim, COLOR.edge).box([a + 0.08, b - 0.08], [1.8, 1.86], trim, COLOR.edge);
      for (let i = 0; i < width; i++) {
        const x: Span = [a + i * TILE + 0.03, a + (i + 1) * TILE - 0.03];
        p.box(x, [0.42, 0.86], [z(-0.13), z(-0.01)], priority ? COLOR.prioritySeat : COLOR.seat, 0.05);
      }
      for (const x of [a + 0.03, b - 0.03]) {
        p.pole(x, [0.36, CEILING], side * POLE_Z, 0.018, COLOR.pole).box([x - 0.015, x + 0.015], [0.4, 1.05], [z(-0.6), z(0)], COLOR.pole);
      }
      for (const x of [a, b]) p.pole(x, [2.1, CEILING], z(-0.845), 0.014, COLOR.pole);
      p.box([a + 0.1, b - 0.1], [1.93, 1.96], [z(-0.34), z(0)], COLOR.pole);
    }
    for (const door of DOORS) {
      const a = toWorldX(car + door), b = toWorldX(car + door + 2);
      p.box([a, b], [1.96, CEILING], thick, COLOR.wall);
      p.box([a - 0.05, a], [0.02, 2], trim, COLOR.edge).box([b, b + 0.05], [0.02, 2], trim, COLOR.edge);
    }
    p.box([toWorldX(car + 1), toWorldX(car + 28)], [2.08, 2.11], [z(-0.86), z(-0.83)], COLOR.pole);
  }
  // 연결 통로의 주름막
  return p.box([GANGWAY.from + 0.14, GANGWAY.to - 0.14], [-0.1, 2.1], [side * 0.62, side * 0.7], COLOR.bellows).build();
}

export function buildSideGlass(side: Side) {
  return merge(
    CAR_TILES.flatMap((car) =>
      BENCHES.map(({ tile, width }) =>
        new THREE.PlaneGeometry(width * TILE - 0.24, 0.9).translate(toWorldX(car + tile + width / 2), 1.37, fromWall(side)(0.06)),
      ),
    ),
  );
}

/** 문의 왼쪽 짝(0)이나 오른쪽 짝(1). 같은 쪽 문을 한 번에 밀려고 모아 만든다 */
export type DoorHalf = 0 | 1;

export function buildDoorLeaves(side: Side, half: DoorHalf) {
  const p = new Parts();
  const z = fromWall(side);
  const thick: Span = [z(0.03), z(0.09)];
  for (const car of CAR_TILES) {
    for (const door of DOORS) {
      const a = toWorldX(car + door + half), b = a + TILE;
      p.box([a, b], [0.02, 0.95], thick, COLOR.door).box([a, b], [1.68, 1.96], thick, COLOR.door);
      p.box([a, a + 0.12], [0.95, 1.68], thick, COLOR.door).box([b - 0.12, b], [0.95, 1.68], thick, COLOR.door);
      p.box(half ? [a, a + 0.02] : [b - 0.02, b], [0.02, 1.96], [z(0.025), z(0.095)], COLOR.frame);
    }
  }
  return p.build();
}

export function buildDoorGlass(side: Side, half: DoorHalf) {
  return merge(
    CAR_TILES.flatMap((car) =>
      DOORS.map((door) =>
        new THREE.PlaneGeometry(TILE - 0.24, 0.73).translate(toWorldX(car + door + half + 0.5), 1.315, fromWall(side)(0.06)),
      ),
    ),
  );
}

/** 통로 구멍이 난 칸 끝 벽 */
function addEndWall(p: Parts, x: Span) {
  p.box(x, [0.02, CEILING], [-HALF_WIDTH, -0.5], COLOR.wall).box(x, [0.02, CEILING], [0.5, HALF_WIDTH], COLOR.wall);
  return p.box(x, [2, CEILING], [-0.5, 0.5], COLOR.wall);
}

/** 두 칸이 만나는 벽. 문 없이 늘 열려 있다 */
export function buildInnerEnds() {
  const p = new Parts();
  addEndWall(p, [GANGWAY.from, GANGWAY.from + 0.14]);
  return addEndWall(p, [GANGWAY.to - 0.14, GANGWAY.to]).build();
}

/** 맨 앞과 맨 뒤의 벽과 닫힌 문 */
export function buildOuterEnd(end: Side) {
  const x = (d: number) => end * (HALF_LENGTH + d);
  const p = addEndWall(new Parts(), [x(0), x(0.14)]);
  const leaf: Span = [x(0.03), x(0.1)];
  p.box(leaf, [0.02, 0.9], [-0.5, 0.5], COLOR.door).box(leaf, [1.75, 2], [-0.5, 0.5], COLOR.door);
  return p.box(leaf, [0.9, 1.75], [-0.5, -0.34], COLOR.door).box(leaf, [0.9, 1.75], [0.34, 0.5], COLOR.door).build();
}

/** 앞뒤로 이어진 다른 칸. 겉모습만 있다 */
export function buildNeighbors() {
  const p = new Parts();
  const wide = (extra: number): Span => [-HALF_WIDTH - extra, HALF_WIDTH + extra];
  for (const end of SIDES) {
    const a = end * (HALF_LENGTH + 0.95), b = end * (HALF_LENGTH + 21);
    p.box([a, b], [-0.95, CEILING + 0.14], wide(0.14), COLOR.body, 0.12).box([a, b], [-0.32, -0.14], wide(0.16), COLOR.stripe);
    p.box([a, b], [0.95, 1.8], wide(0.15), "#5f7487").box([a - end * 0.02, a], [0.05, 2], [-0.55, 0.55], "#5a6068");
    p.box([end * (HALF_LENGTH + 0.2), a], [-0.1, 2.2], [-0.8, 0.8], COLOR.frame);
  }
  return p.build();
}

export function buildCeiling() {
  const p = new Parts();
  for (const car of CAR_TILES) {
    const x: Span = [toWorldX(car + 1), toWorldX(car + 28)];
    p.box(x, [CEILING, CEILING + 0.12], [-HALF_WIDTH - 0.12, HALF_WIDTH + 0.12], COLOR.ceiling);
    p.box(x, [CEILING - 0.05, CEILING], [-0.34, 0.34], "#dfe3e6");
  }
  return p.box([GANGWAY.from, GANGWAY.to], [2.1, 2.2], [-0.7, 0.7], COLOR.bellows).build();
}

export function buildLamps() {
  const p = new Parts();
  for (const car of CAR_TILES) {
    for (const side of SIDES) {
      for (let i = 0; i < 6; i++) {
        const x = toWorldX(car + 1) + 0.35 + i * 3.33;
        p.box([x, x + 3], [CEILING - 0.03, CEILING - 0.002], [side * 0.62, side * 0.86], "#ffffff");
      }
    }
  }
  return p.build();
}

export function buildStrap() {
  return new Parts()
    .box([-0.012, 0.012], [-0.2, 0], [-0.012, 0.012], "#dfe3e6")
    .add(new THREE.TorusGeometry(0.066, 0.013, 6, 18).translate(0, -0.26, 0), "#fbfbfa")
    .build();
}
