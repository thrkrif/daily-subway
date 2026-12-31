import { CAR_TILES, DOORS, GANGWAY, HALF_LENGTH, toWorldX } from "./layout";

export type Spot = { x: number; z: number };

/** 몸의 중심이 끝 벽에서 떨어져 있어야 하는 거리 */
const BODY = 0.35;
const END = HALF_LENGTH - BODY;
/** 한가운데에서 옆으로 갈 수 있는 거리 */
const AISLE = 1.2;
const DOORWAY = 1.72;
const NARROW = 0.3;

const NARROW_FROM = GANGWAY.from - BODY;
const NARROW_TO = GANGWAY.to + BODY;
const doorways = CAR_TILES.flatMap((car) => DOORS.map((door) => [toWorldX(car + door) + 0.22, toWorldX(car + door + 2) - 0.22]));

const clamp = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v));

function halfWidthAt(x: number) {
  if (x > NARROW_FROM && x < NARROW_TO) return NARROW;
  return doorways.some(([from, to]) => x > from && x < to) ? DOORWAY : AISLE;
}

export function onFloor({ x, z }: Spot): boolean {
  return Math.abs(x) <= END + 1e-6 && Math.abs(z) <= halfWidthAt(x) + 1e-6;
}

export function clampToFloor({ x, z }: Spot): Spot {
  const inside = clamp(x, END);
  return { x: inside, z: clamp(z, halfWidthAt(inside)) };
}

/** 바닥 위에서 조금 움직인다. 막히면 막히지 않은 방향으로만 간다 */
export function slide(from: Spot, dx: number, dz: number): Spot {
  const x = clamp(from.x + dx, END);
  return clampToFloor({ x: Math.abs(from.z) <= halfWidthAt(x) + 1e-6 ? x : from.x, z: from.z + dz });
}

/** -1 은 앞 칸, 0 은 연결 통로, 1 은 뒤 칸 */
const zoneOf = (x: number) => (x <= NARROW_FROM ? -1 : x >= NARROW_TO ? 1 : 0);
const gateOf = (zone: number): Spot => ({ x: zone < 0 ? NARROW_FROM : NARROW_TO, z: 0 });
/** 문 앞에 붙어 있으면 의자 끝에 걸리지 않게 먼저 나오는 자리 */
const aisleBeside = ({ x, z }: Spot): Spot[] => (Math.abs(z) > AISLE ? [{ x, z: clamp(z, AISLE) }] : []);

/** 바닥 위의 두 자리 사이를 의자와 벽에 걸리지 않고 지나는 자리들. 마지막이 `to` 다 */
export function pathTo(from: Spot, to: Spot): Spot[] {
  const zones = [zoneOf(from.x), zoneOf(to.x)];
  const gates = zones[0] === zones[1] ? [] : zones.filter((zone) => zone !== 0).map(gateOf);
  return [...aisleBeside(from), ...gates, ...aisleBeside(to), to];
}
