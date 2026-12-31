import { expect, test } from "vitest";
import { routeMaps } from "./routeMap";

test.each(Object.entries(routeMaps))("%s 노선도는 역마다 이름이 하나씩 있고 그림 안에 들어간다", (_, map) => {
  const [, , width, height] = map.viewBox.split(" ").map(Number);

  expect(new Set(map.stops.map((s) => s.name)).size).toBe(map.stops.length);
  for (const { x, y } of map.stops) {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(height);
  }
});

test("갈아타는 역에만 다른 노선을 표시한다", () => {
  const stop = (name: string) => routeMaps.line2.stops.find((s) => s.name === name);

  expect(stop("왕십리")?.chips?.lines).toEqual(["5", "경의", "수인"]);
  expect(stop("한양대")?.chips).toBeUndefined();
});
