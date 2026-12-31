import { expect, test } from "vitest";
import { GANGWAY, HALF_LENGTH, seats } from "./layout";
import { placeNpcs } from "./npc";

test.each([0, 10, 20, 100])("%i명을 자리가 겹치지 않게 놓는다", (count) => {
  const npcs = placeNpcs(count);
  const taken = npcs.flatMap((npc) => (npc.seat === null ? [] : [npc.seat]));

  expect(npcs).toHaveLength(count);
  expect(new Set(taken).size).toBe(taken.length);
  expect(taken.every((seat) => seat in seats)).toBe(true);
});

test("서 있는 NPC 는 통로에 있고 벽이나 의자에 겹치지 않는다", () => {
  for (const npc of placeNpcs(100).filter((n) => n.seat === null)) {
    expect(Math.abs(npc.x)).toBeLessThan(HALF_LENGTH - 0.3);
    expect(npc.x < GANGWAY.from || npc.x > GANGWAY.to).toBe(true);
    expect(Math.abs(npc.z)).toBeLessThanOrEqual(1.2);
  }
});

test("수를 늘려도 먼저 있던 NPC 는 그대로다", () => {
  expect(placeNpcs(20).slice(0, 10).map((n) => n.id)).toEqual(placeNpcs(10).map((n) => n.id));
});
