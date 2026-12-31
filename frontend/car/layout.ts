/**
 * 객차의 배치. 원본은 시안의 칸 배치이고, 서버와 주고받는 좌표도 이 칸을 단위로 쓴다(API 5장).
 *
 * 칸 좌표: 앞 칸은 0~28, 연결 통로는 29, 뒤 칸은 30~58. 폭은 5(먼 벽)~13(가까운 벽).
 * 3D 좌표: 두 칸의 한가운데 바닥이 원점. x 는 길이 방향, z 는 폭 방향(가까운 쪽이 +), y 는 높이.
 */
export const TILE = 0.74;
export const HALF_WIDTH = 2;
/** 의자 끝에 선 기둥의 폭 방향 자리. 안쪽이 통로다 */
export const POLE_Z = HALF_WIDTH - 0.62;
export const CEILING = 2.5;
/** 천장 등 두 줄의 폭 방향 자리 */
export const LAMP_Z = 0.74;
/** 창문 위에서 천장까지 안쪽으로 기울어 나온 면. 화면이 여기에 붙는다. 깊이는 벽에서 잰다 */
export const HEADER = { bottom: 2.02, bottomDepth: 0.1, topDepth: 0.31 } as const;

/** 두 칸이 시작하는 칸 좌표. 한 칸은 29칸이고 양 끝 한 칸은 벽이다 */
export const CAR_TILES = [0, 30] as const;
/** 칸마다 문이 시작하는 자리. 문은 두 칸 너비다 */
export const DOORS = [3, 10, 17, 24] as const;
/** 칸마다 의자가 시작하는 자리와 너비 */
export const BENCHES = [
  { tile: 1, width: 2, priority: true },
  { tile: 5, width: 5, priority: false },
  { tile: 12, width: 5, priority: false },
  { tile: 19, width: 5, priority: false },
  { tile: 26, width: 2, priority: true },
] as const;

const CENTER_X = 29.5;
const CENTER_Y = 9;
const TILE_DEPTH = 0.5;

export const toWorldX = (tileX: number) => (tileX - CENTER_X) * TILE;
export const toWorldZ = (tileY: number) => (tileY - CENTER_Y) * TILE_DEPTH;
export const toTileX = (x: number) => x / TILE + CENTER_X;
export const toTileY = (z: number) => z / TILE_DEPTH + CENTER_Y;

/** 원점에서 양 끝 벽까지 */
export const HALF_LENGTH = toWorldX(58);

/** -1 은 먼 쪽 벽, 1 은 가까운 쪽 벽 */
export type Side = -1 | 1;
export const SIDES: readonly Side[] = [-1, 1];

export type Seat = { x: number; z: number; side: Side };

/** 자리 번호는 이 배열의 차례다. 서버와 화면이 같은 번호를 쓴다 */
export const seats: readonly Seat[] = CAR_TILES.flatMap((car) =>
  BENCHES.flatMap(({ tile, width }) =>
    SIDES.flatMap((side) =>
      Array.from({ length: width }, (_, i) => ({ x: toWorldX(car + tile + i + 0.5), z: side * 1.72, side })),
    ),
  ),
);

/** 의자 높이의 그 자리에 있는 자리 번호 */
export function seatAt(x: number, z: number): number | null {
  if (Math.abs(z) < POLE_Z || Math.abs(z) > HALF_WIDTH + 0.3) return null;
  const index = seats.findIndex((seat) => seat.side === Math.sign(z) && Math.abs(seat.x - x) <= TILE / 2);
  return index < 0 ? null : index;
}

type Point = { x: number; y: number; z: number };
const SEAT_HEIGHT = 0.38;
const BACKREST_TOP = 0.86;

/** 시선이 의자에 닿는 곳. 등받이를 누르면 그 앞의 방석으로 본다. `seatAt` 에 넘겨 자리를 찾는다 */
export function seatSpot(from: Point, direction: Point): { x: number; z: number } | null {
  if (direction.z) {
    const wall = Math.sign(direction.z) * HALF_WIDTH;
    const distance = (wall - from.z) / direction.z;
    const height = from.y + direction.y * distance;
    if (distance > 0 && height >= SEAT_HEIGHT && height <= BACKREST_TOP) return { x: from.x + direction.x * distance, z: wall };
  }
  const distance = (SEAT_HEIGHT - from.y) / direction.y;
  return distance > 0 && Number.isFinite(distance) ? { x: from.x + direction.x * distance, z: from.z + direction.z * distance } : null;
}

export type Room = { from: number; to: number; halfWidth: number };

const cars: Room[] = CAR_TILES.map((car) => ({ from: toWorldX(car + 1), to: toWorldX(car + 28), halfWidth: HALF_WIDTH }));
export const GANGWAY: Room = { from: cars[0].to, to: cars[1].from, halfWidth: 0.5 };

/** 몇 호차인지. 연결 통로에서는 null */
export function carNumberAt(x: number): number | null {
  const index = cars.indexOf(roomAt(x));
  return index < 0 ? null : index + 1;
}

const wideWindows = CAR_TILES.flatMap((car) => BENCHES.filter(({ priority }) => !priority).map(({ tile, width }) => toWorldX(car + tile + width / 2)));

/** 그 자리에서 가장 가까운 큰 창문의 한가운데 */
export const nearestWindow = (x: number) => wideWindows.reduce((best, at) => (Math.abs(at - x) < Math.abs(best - x) ? at : best));

/** 그 자리를 둘러싼 공간. 벽을 넘지 않게 할 때 쓴다 */
export function roomAt(x: number): Room {
  if (x < GANGWAY.from) return cars[0];
  return x > GANGWAY.to ? cars[1] : GANGWAY;
}
