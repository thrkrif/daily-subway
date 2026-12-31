import { describe, expect, test } from "vitest";
import { ROWS, buildingAt, treeAt } from "./town";

const indexes = Array.from({ length: 400 }, (_, i) => i);

describe("건물", () => {
  test("선로와 승강장을 가리지 않게 떨어져 선다", () => {
    for (const row of ROWS) for (const side of [-1, 1] as const) for (const i of indexes) {
      const { z, depth } = buildingAt(row, side, i);
      expect(z * side - depth / 2).toBeGreaterThan(12);
    }
  });

  test("같은 자리에는 언제나 같은 건물이 있다", () => {
    expect(buildingAt(ROWS[0], -1, 17)).toEqual(buildingAt(ROWS[0], -1, 17));
  });

  test("아파트, 빌딩, 벽돌 건물이 모두 섞인다", () => {
    for (const row of ROWS) expect(new Set(indexes.map((i) => buildingAt(row, 1, i).kind)).size).toBe(3);
  });
});

test("나무는 건너뛰는 자리가 있어 줄지어 선 느낌이 덜하다", () => {
  const trees = indexes.map((i) => treeAt(0, -1, i));

  expect(trees.filter((tree) => tree === null).length).toBeGreaterThan(50);
  for (const tree of trees) if (tree) expect(tree.z).toBeLessThan(-12);
});
