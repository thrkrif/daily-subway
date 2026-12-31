import * as THREE from "three";
import { FINISH } from "./finish";
import { CAR_TILES, CEILING, DOORS, GANGWAY, HALF_LENGTH, HALF_WIDTH, LAMP_Z, SIDES, toWorldX, type Side } from "./layout";
import { Parts, type Span } from "./parts";
import { benches } from "./seatGeometry";

const insides: Span[] = CAR_TILES.map((car) => [toWorldX(car + 1), toWorldX(car + 28)]);

export function buildFloor() {
  const p = new Parts();
  for (const inside of insides) {
    p.box(inside, [-0.12, 0], [-HALF_WIDTH, HALF_WIDTH], FINISH.floor).box(inside, [0, 0.004], [-0.5, 0.5], FINISH.lane);
  }
  return p.box([GANGWAY.from, GANGWAY.to], [-0.12, 0.002], [-0.62, 0.62], FINISH.floor).build();
}

/** 문 앞의 노란 바닥과 점자 돌기, 문턱 */
export function buildDoorsteps() {
  const p = new Parts();
  for (const car of CAR_TILES) {
    for (const door of DOORS) {
      const a = toWorldX(car + door), b = toWorldX(car + door + 2);
      for (const side of SIDES) {
        p.box([a - 0.04, b + 0.04], [0, 0.006], [side * 1.52, side * HALF_WIDTH], FINISH.doorZone);
        p.box([a, b], [0, 0.012], [side * (HALF_WIDTH - 0.09), side * (HALF_WIDTH + 0.1)], FINISH.steel);
        for (let i = 0; i < 13; i++) {
          for (const z of [1.62, 1.74]) {
            p.add(new THREE.CylinderGeometry(0.018, 0.03, 0.014, 7).translate(a + 0.07 + (i * (b - a - 0.14)) / 12, 0.012, side * z), FINISH.doorZone);
          }
        }
      }
    }
  }
  return p.build();
}

/** 객차 바깥의 옆면과 바닥 아래 */
export function buildShell() {
  const p = new Parts();
  for (const [from, to] of insides) {
    const shell: Span = [from - 0.2, to + 0.2];
    p.box([from, to], [-0.95, -0.12], [-HALF_WIDTH + 0.2, HALF_WIDTH - 0.2], FINISH.dark);
    for (const side of SIDES) {
      p.box(shell, [-0.95, 0.02], [side * HALF_WIDTH, side * (HALF_WIDTH + 0.14)], FINISH.body);
      p.box(shell, [-0.32, -0.14], [side * (HALF_WIDTH + 0.13), side * (HALF_WIDTH + 0.16)], FINISH.stripe);
    }
    for (const x of [-7.4, -5.6, 5.6, 7.4]) {
      for (const z of [-1.2, 1.2]) {
        const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 20).rotateX(Math.PI / 2);
        p.add(wheel.translate((from + to) / 2 + x, -1.12, z), FINISH.wheel);
      }
    }
  }
  // 벽을 걷어 냈을 때 남는 밑동. 방석보다 낮아 아무것도 가리지 않는다
  for (const { a, b } of benches) {
    for (const side of SIDES) p.box([a, b], [0.02, 0.33], [side * (HALF_WIDTH + 0.005), side * (HALF_WIDTH + 0.115)], FINISH.body);
  }
  return p.build();
}

/** 통로 구멍이 난 칸 끝 벽 */
function addEndWall(p: Parts, x: Span) {
  p.box(x, [0.02, CEILING], [-HALF_WIDTH, -0.5], FINISH.wall).box(x, [0.02, CEILING], [0.5, HALF_WIDTH], FINISH.wall);
  // 통로 둘레의 테두리
  const rim: Span = [Math.min(...x) - 0.03, Math.max(...x) + 0.03];
  for (const side of SIDES) p.box(rim, [0.01, 2.05], [side * 0.5, side * 0.56], FINISH.frame, 0.015);
  p.box(rim, [2, 2.06], [-0.56, 0.56], FINISH.frame, 0.015);
  return p.box(x, [2, CEILING], [-0.5, 0.5], FINISH.wall);
}

/** 두 칸이 만나는 벽. 문 없이 늘 열려 있다 */
export function buildInnerEnds() {
  const p = new Parts();
  addEndWall(p, [GANGWAY.from, GANGWAY.from + 0.14]);
  addEndWall(p, [GANGWAY.to - 0.14, GANGWAY.to]);
  addExtinguisher(p, GANGWAY.from - 0.1, -0.86);
  addExtinguisher(p, GANGWAY.to + 0.1, 0.86);
  return p.build();
}

/** 벽에 걸린 소화기 */
function addExtinguisher(p: Parts, x: number, z: number) {
  const at = (g: THREE.BufferGeometry, y: number) => g.translate(x, y, z);
  p.add(at(new THREE.CylinderGeometry(0.068, 0.068, 0.32, 16), 0.3), FINISH.extinguisher);
  p.add(at(new THREE.SphereGeometry(0.068, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.46), FINISH.extinguisher);
  p.add(at(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 10), 0.55), FINISH.rubber);
  p.box([x - 0.03, x + 0.03], [0.58, 0.605], [z - 0.07, z + 0.05], FINISH.rubber, 0.01);
  p.box([x - 0.085, x + 0.085], [0.24, 0.27], [z - 0.075, z + 0.075], FINISH.steel, 0.01);
}

/** 맨 앞과 맨 뒤의 벽과 닫힌 문 */
export function buildOuterEnd(end: Side) {
  const x = (d: number) => end * (HALF_LENGTH + d);
  const p = addEndWall(new Parts(), [x(0), x(0.14)]);
  const leaf: Span = [x(0.03), x(0.1)];
  p.box(leaf, [0.02, 0.9], [-0.5, 0.5], FINISH.door).box(leaf, [1.75, 2], [-0.5, 0.5], FINISH.door);
  return p.box(leaf, [0.9, 1.75], [-0.5, -0.34], FINISH.door).box(leaf, [0.9, 1.75], [0.34, 0.5], FINISH.door).build();
}

/** 앞뒤로 이어진 다른 칸. 겉모습만 있다 */
export function buildNeighbors() {
  const p = new Parts();
  const wide = (extra: number): Span => [-HALF_WIDTH - extra, HALF_WIDTH + extra];
  for (const end of SIDES) {
    const a = end * (HALF_LENGTH + 0.95), b = end * (HALF_LENGTH + 21);
    p.box([a, b], [-0.95, CEILING + 0.14], wide(0.14), FINISH.body, 0.12).box([a, b], [-0.32, -0.14], wide(0.16), FINISH.stripe);
    p.box([a, b], [0.95, 1.8], wide(0.15), "#5f7487").box([a - end * 0.02, a], [0.05, 2], [-0.55, 0.55], "#5a6068");
    p.box([end * (HALF_LENGTH + 0.2), a], [-0.1, 2.2], [-0.8, 0.8], FINISH.frame);
  }
  return p.build();
}

export function buildCeiling() {
  const p = new Parts();
  for (const x of insides) {
    p.box(x, [CEILING, CEILING + 0.12], [-HALF_WIDTH - 0.12, HALF_WIDTH + 0.12], FINISH.ceiling);
    // 가운데로 내려온 바람길과 그 양옆의 바람 구멍
    p.box(x, [CEILING - 0.07, CEILING], [-0.36, 0.36], FINISH.ceiling, 0.03);
    for (const side of SIDES) {
      p.box(x, [CEILING - 0.074, CEILING - 0.05], [side * 0.27, side * 0.3], FINISH.slot);
      for (const edge of [-0.14, 0.14]) {
        const z = side * (LAMP_Z + edge);
        p.box(x, [CEILING - 0.05, CEILING], [z - 0.014, z + 0.014], FINISH.frame);
      }
    }
    for (let i = 0; i < 8; i++) {
      const middle = x[0] + ((i + 0.5) * (x[1] - x[0])) / 8;
      p.box([middle - 0.42, middle + 0.42], [CEILING - 0.082, CEILING - 0.06], [-0.2, 0.2], FINISH.vent, 0.01);
      for (let slot = -3; slot <= 3; slot++) {
        p.box([middle - 0.38, middle + 0.38], [CEILING - 0.085, CEILING - 0.07], [slot * 0.052 - 0.011, slot * 0.052 + 0.011], FINISH.slot);
      }
    }
  }
  return p.box([GANGWAY.from, GANGWAY.to], [2.1, 2.2], [-0.7, 0.7], FINISH.bellows).build();
}

export function buildLamps() {
  const p = new Parts();
  for (const car of CAR_TILES) {
    for (const side of SIDES) {
      for (let i = 0; i < 6; i++) {
        const x = toWorldX(car + 1) + 0.35 + i * 3.33;
        p.box([x, x + 3], [CEILING - 0.03, CEILING - 0.002], [side * (LAMP_Z - 0.12), side * (LAMP_Z + 0.12)], "#ffffff");
      }
    }
  }
  return p.build();
}

export function buildStrap() {
  return new Parts()
    .box([-0.012, 0.012], [-0.2, 0], [-0.012, 0.012], FINISH.seatShell)
    .box([-0.018, 0.018], [-0.012, 0.035], [-0.03, 0.03], FINISH.housing)
    .add(new THREE.TorusGeometry(0.066, 0.014, 6, 16).translate(0, -0.26, 0), { color: "#fbfbfa", gloss: 0.35 })
    .build();
}
