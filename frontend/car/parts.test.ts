import type * as THREE from "three";
import { expect, test } from "vitest";
import { Parts, roundedBox, splitAlongX } from "./parts";

test("같은 상자를 여러 번 놓아도 서로 옮기거나 칠하지 않는다", () => {
  const first = new Parts().box([0, 1], [0, 1], [0, 1], "#ff0000", 0.05).build();
  const second = new Parts().box([4, 5], [0, 1], [0, 1], { color: "#00ff00", gloss: 0.5 }, 0.05).build();
  first.computeBoundingBox();
  second.computeBoundingBox();

  expect(first.boundingBox?.min.x).toBeCloseTo(0);
  expect(second.boundingBox?.min.x).toBeCloseTo(4);
  expect(first.getAttribute("gloss")).toBeUndefined();
  expect([...first.getAttribute("color").array.slice(0, 3)]).toEqual([1, 0, 0]);
});

test("베낀 상자는 다시 계산하지 않는 가벼운 도형이다", () => {
  expect(roundedBox(1, 1, 1, 0.05).type).toBe("BufferGeometry");
});

test("길이 방향으로 나눠도 삼각형이 빠지거나 겹치지 않고, 조각은 제자리에 있다", () => {
  const build = () => new Parts().box([-9, -7], [0, 1], [0, 1], "#ff0000").box([-1, 0], [0, 1], [0, 1], "#00ff00").box([5, 7], [0, 1], [0, 1], "#0000ff").build();
  const corners = (geometry: THREE.BufferGeometry) => {
    const { position, color } = geometry.attributes;
    return Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i), color.getX(i), color.getZ(i)].join());
  };

  const pieces = splitAlongX(build(), 6);

  expect(pieces.flatMap(corners).sort()).toEqual(corners(build()).sort());
  expect(pieces.length).toBeGreaterThan(2);
  for (const piece of pieces) {
    piece.computeBoundingBox();
    expect(piece.boundingBox!.max.x - piece.boundingBox!.min.x).toBeLessThanOrEqual(8);
  }
});
