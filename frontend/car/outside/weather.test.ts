import * as THREE from "three";
import { describe, expect, test } from "vitest";
import { PHASES } from "./phase";
import { paletteFor } from "./weather";

const brightness = (color: string) => {
  const { r, g, b } = new THREE.Color(color).convertLinearToSRGB();
  return (r + g + b) / 3;
};

test("맑으면 아무것도 내리지 않는다", () => {
  for (const phase of PHASES) expect(paletteFor(phase, "clear")).toMatchObject({ falling: null, rainbow: 0, cover: { amount: 0 } });
});

describe("눈과 비는 쉬어 가는 느낌이다(PRD FR-0505)", () => {
  test("지평선의 하늘이 맑은 날보다 어둡지 않다", () => {
    for (const phase of PHASES) for (const weather of ["snow", "rain"] as const) {
      expect(brightness(paletteFor(phase, weather).sky.low)).toBeGreaterThanOrEqual(brightness(paletteFor(phase, "clear").sky.low) - 0.01);
    }
  });

  test("무지개는 비 올 때, 밤이 아니면 뜬다", () => {
    expect(PHASES.map((phase) => paletteFor(phase, "rain").rainbow > 0)).toEqual([true, true, true, false]);
    expect(paletteFor("day", "snow").rainbow).toBe(0);
  });
});
