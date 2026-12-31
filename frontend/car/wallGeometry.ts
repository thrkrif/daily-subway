import * as THREE from "three";
import { FINISH } from "./finish";
import { BENCHES, CAR_TILES, CEILING, DOORS, GANGWAY, HALF_WIDTH, HEADER, TILE, toWorldX, type Side } from "./layout";
import { merge, Parts, type Hole, type Span } from "./parts";
import { addBackrests, addSeatPoles, benches } from "./seatGeometry";

/** 벽에서 안쪽(-)이나 바깥쪽(+)으로 잰 폭 방향 자리 */
const fromWall = (side: Side) => (distance: number) => side * (HALF_WIDTH + distance);

/** 모든 문의 시작과 끝 */
const doorways = CAR_TILES.flatMap((car) => DOORS.map((door) => ({ a: toWorldX(car + door), b: toWorldX(car + door + 2) })));

/** 기울어 나온 면이 똑바로 선 벽에서 벌어진 각도 */
const HEADER_LEAN = Math.atan((HEADER.topDepth - HEADER.bottomDepth) / (CEILING - HEADER.bottom));
const HEADER_Y = (HEADER.bottom + CEILING) / 2;
/** 자른 면의 높이. 천장에 딱 붙으면 천장 그림자가 얼룩진다 */
const CAP = CEILING - 0.03;
const HEADER_DEPTH = (HEADER.bottomDepth + HEADER.topDepth) / 2;

/** 기울어 나온 면 위의 자리. `lift` 는 면에서 띄우는 거리 */
export function onHeader(side: Side, lift: number) {
  return {
    y: HEADER_Y - Math.sin(HEADER_LEAN) * lift,
    z: side * (HALF_WIDTH - HEADER_DEPTH - Math.cos(HEADER_LEAN) * lift),
    tilt: -side * HEADER_LEAN,
  };
}

const windowHole = (a: number, b: number): Hole => ({ x: [a + 0.12, b - 0.12], y: [0.95, 1.8], radius: 0.11 });
const doorHole = (a: number, b: number): Hole => ({ x: [a + 0.13, b - 0.13], y: [0.96, 1.67], radius: 0.09 });

/** 구멍 둘레의 테두리 */
function addRim(p: Parts, hole: Hole, width: number, depth: Span) {
  const wider = ([from, to]: Span): Span => [from - width, to + width];
  p.frame(wider(hole.x), wider(hole.y), depth, hole, FINISH.frame, hole.radius + width);
}

export function buildSideWall(side: Side) {
  const p = new Parts();
  const z = fromWall(side);
  const thick: Span = [z(0), z(0.12)];
  for (const { a, b } of benches) {
    const hole = windowHole(a, b);
    p.frame([a, b], [0.02, HEADER.bottom + 0.02], thick, hole, FINISH.wall);
    addRim(p, hole, 0.05, [z(-0.035), z(0.03)]);
    addRim(p, hole, 0.018, [z(0.03), z(0.13)]);
  }
  addBackrests(p, side);
  addSeatPoles(p, side, CEILING);
  addRack(p, z);
  for (const { a, b } of doorways) {
    p.box([a, b], [1.96, HEADER.bottom + 0.02], thick, FINISH.wall);
    // 문틀은 벽보다 앞으로 나온다
    for (const x of [a, b]) p.box([x - 0.045, x + 0.03], [0.01, 2.02], [z(-0.06), z(0.13)], FINISH.frame, 0.02);
    p.box([a, b], [1.93, 2.02], [z(-0.06), z(0.03)], FINISH.frame, 0.015);
  }
  for (const car of CAR_TILES) {
    const x: Span = [toWorldX(car + 1), toWorldX(car + 28)];
    p.box(x, [HEADER.bottom, CAP], [z(0.02), z(0.12)], FINISH.wall);
    p.prism(x, [[z(0.03), HEADER.bottom], [z(-HEADER.bottomDepth), HEADER.bottom], [z(-HEADER.topDepth), CAP - 0.012], [z(0.03), CAP - 0.012]], FINISH.panel);
    // 천장을 걷어 냈을 때 보이는 자른 면
    p.box(x, [CAP - 0.012, CAP], [z(-HEADER.topDepth), z(0.12)], FINISH.cut);
    p.box(x, [HEADER.bottom - 0.012, HEADER.bottom + 0.012], [z(-HEADER.bottomDepth - 0.012), z(0)], FINISH.frame);
    addStrapRail(p, x, z);
  }
  addScreenFrames(p, side);
  addBellows(p, side);
  return p.build();
}

/** 창문 위의 선반. 관 넷을 받침이 받친다 */
function addRack(p: Parts, z: (distance: number) => number) {
  for (const { a, b, width } of benches) {
    const from = a + 0.1, to = b - 0.1;
    for (const depth of [-0.1, -0.18, -0.26]) p.beam([from, 1.9, z(depth)], [to, 1.9, z(depth)], 0.008, FINISH.steel);
    p.beam([from, 1.925, z(-0.35)], [to, 1.925, z(-0.35)], 0.014, FINISH.steel);
    const count = Math.max(2, Math.round(width / 1.6) + 1);
    for (let i = 0; i < count; i++) {
      const x = from + ((to - from) * i) / (count - 1);
      p.prism([x - 0.009, x + 0.009], [[z(0), 1.81], [z(0), 1.9], [z(-0.36), 1.925], [z(-0.36), 1.895]], FINISH.steel);
    }
  }
}

/** 손잡이를 거는 봉과, 봉을 천장에 매단 기둥 */
function addStrapRail(p: Parts, [from, to]: Span, z: (distance: number) => number) {
  p.beam([from, 2.095, z(-0.845)], [to, 2.095, z(-0.845)], 0.017, FINISH.steel);
  const count = 9;
  for (let i = 0; i <= count; i++) {
    const x = from + 0.1 + ((to - from - 0.2) * i) / count;
    p.pole(x, [2.095, CEILING], z(-0.845), 0.012, FINISH.steel);
  }
}

/** 화면과 문 위 LED 를 끼우는 틀 */
function addScreenFrames(p: Parts, side: Side) {
  const { y, z, tilt } = onHeader(side, 0);
  const add = (x: number, width: number, height: number) => {
    const g = new THREE.BoxGeometry(width, height, 0.05).rotateX(tilt).translate(x, y, z);
    p.add(g, FINISH.housing);
  };
  for (const { a, b, priority } of benches) if (!priority) add((a + b) / 2, 2.38, 0.485);
  for (const { a, b } of doorways) add((a + b) / 2, 1.46, 0.34);
}

/** 연결 통로의 주름막 */
function addBellows(p: Parts, side: Side) {
  const from = GANGWAY.from + 0.14, to = GANGWAY.to - 0.14;
  p.box([from, to], [-0.1, 2.1], [side * 0.62, side * 0.7], FINISH.bellows);
  for (let x = from + 0.03; x < to - 0.02; x += 0.075) p.box([x, x + 0.03], [0, 2.1], [side * 0.565, side * 0.63], FINISH.bellowsFold, 0.012);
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
  for (const doorway of doorways) {
    const a = doorway.a + half * TILE, b = a + TILE;
    const hole = doorHole(a, b);
    p.frame([a, b], [0.02, 1.96], [z(0.03), z(0.09)], hole, FINISH.door);
    addRim(p, hole, 0.03, [z(0.012), z(0.03)]);
    addRim(p, hole, 0.02, [z(0.09), z(0.1)]);
    // 두 짝이 맞닿는 고무와, 손을 넣는 홈
    const edge = half ? a : b, inward = half ? 1 : -1;
    p.box([edge, edge + inward * 0.024], [0.02, 1.96], [z(0.02), z(0.1)], FINISH.rubber);
    p.box([edge + inward * 0.055, edge + inward * 0.095], [0.98, 1.2], [z(0.02), z(0.034)], FINISH.rubber, 0.006);
    // 아래쪽을 덧댄 판
    p.box([a + 0.05, b - 0.05], [0.08, 0.42], [z(0.02), z(0.04)], FINISH.steel, 0.008);
  }
  return p.build();
}

export function buildDoorGlass(side: Side, half: DoorHalf) {
  return merge(
    doorways.map(({ a }) =>
      new THREE.PlaneGeometry(TILE - 0.24, 0.73).translate(a + (half + 0.5) * TILE, 1.315, fromWall(side)(0.06)),
    ),
  );
}
