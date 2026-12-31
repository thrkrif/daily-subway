import { expect, test } from "vitest";
import { Parts, roundedBox } from "./parts";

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
