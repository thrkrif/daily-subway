import { expect, test } from "vitest";
import { phaseAt } from "./phase";

test.each([
  ["2026-12-31T04:59:00+09:00", "night"],
  ["2026-12-31T05:00:00+09:00", "morning"],
  ["2026-12-31T10:00:00+09:00", "day"],
  ["2026-12-31T17:00:00+09:00", "evening"],
  ["2026-12-31T20:00:00+09:00", "night"],
  ["2026-12-31T00:00:00+09:00", "night"],
])("서울 시각 %s 는 %s", (time, phase) => {
  expect(phaseAt(Date.parse(time))).toBe(phase);
});
