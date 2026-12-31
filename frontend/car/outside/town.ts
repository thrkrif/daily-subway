import type { Side } from "../layout";
import { hash } from "../random";

/** 땅의 높이. 선로는 고가 위에 있다 */
export const LAND = -9;

/** 아파트, 유리 빌딩, 벽돌 건물 */
export const KINDS = [0, 1, 2] as const;
export type Kind = (typeof KINDS)[number];

/** 선로와 나란히 늘어선 건물 한 줄. 멀리 있는 줄은 `share` 만큼 천천히 지나간다 */
export type Row = {
  z: number;
  gap: number;
  width: number;
  height: readonly [number, number];
  /** 아파트까지, 유리 빌딩까지의 누적 비율. 나머지는 벽돌 건물 */
  mix: readonly [number, number];
  range: number;
  share: number;
  roof: boolean;
  salt: number;
};

export const ROWS: readonly Row[] = [
  { z: 25, gap: 7.4, width: 5.6, height: [4, 8.6], mix: [0.15, 0.3], range: 130, share: 1, roof: true, salt: 20 },
  { z: 42, gap: 9.5, width: 7.4, height: [6, 14], mix: [0.45, 0.65], range: 130, share: 1, roof: true, salt: 30 },
  { z: 66, gap: 13, width: 9.5, height: [7, 19], mix: [0.5, 0.85], range: 130, share: 1, roof: false, salt: 40 },
  { z: 162, gap: 8.5, width: 7.6, height: [5, 12], mix: [0.72, 0.86], range: 300, share: 0.13, roof: false, salt: 50 },
  { z: 186, gap: 13, width: 11, height: [8, 20], mix: [0.4, 0.85], range: 330, share: 0.11, roof: false, salt: 60 },
];

/** `x` 는 칸의 한가운데에서 벗어난 거리 */
export type Building = { kind: Kind; x: number; z: number; width: number; height: number; depth: number; tone: number };

export function buildingAt(row: Row, side: Side, index: number): Building {
  const random = (salt: number) => hash(index, (row.salt + salt) * 2 + (side > 0 ? 1 : 0));
  const pick = random(5);
  const kind: Kind = pick < row.mix[0] ? 0 : pick < row.mix[1] ? 1 : 2;
  const [low, high] = row.height;
  return {
    kind,
    x: (random(0) - 0.5) * row.gap * 0.3,
    z: side * (row.z + random(1) * 5),
    width: row.width * (0.72 + random(2) * 0.55) * (kind === 0 ? 1.18 : 1),
    height: (low + (high - low) * random(3) ** 1.8) * (kind === 1 ? 1.25 : 1),
    depth: row.width * (kind === 0 ? 0.6 : 0.9),
    tone: random(4),
  };
}

export const TREE_LINES = [
  { z: 15, gap: 4.2 },
  { z: 19.5, gap: 6.1 },
] as const;

export type Tree = { x: number; z: number; size: number; tone: number };

/** 강 건너 둔치의 나무 */
export function shoreTreeAt(index: number): Tree | null {
  if (hash(index, 71) < 0.3) return null;
  return { x: hash(index, 73) * 2, z: -152, size: 0.6 + hash(index, 72) * 0.5, tone: hash(index, 74) };
}

/** 넷에 하나는 비워 둔다 */
export function treeAt(line: 0 | 1, side: Side, index: number): Tree | null {
  const random = (salt: number) => hash(index, (80 + line * 10 + salt) * 2 + (side > 0 ? 1 : 0));
  if (random(0) < 0.25) return null;
  return { x: random(1) * 2, z: side * (TREE_LINES[line].z + random(2) * 2), size: 0.75 + random(3) * 0.6, tone: random(4) };
}
