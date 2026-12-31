import { expect, test } from "vitest";
import { lookOf } from "./look";

test("같은 승객은 누구의 화면에서나 같은 모습이다", () => {
  expect(lookOf("k3f9")).toEqual(lookOf("k3f9"));
});

test("승객마다 모습이 갈린다", () => {
  const looks = Array.from({ length: 50 }, (_, i) => JSON.stringify(lookOf(`passenger-${i}`)));

  expect(new Set(looks).size).toBeGreaterThan(40);
});
