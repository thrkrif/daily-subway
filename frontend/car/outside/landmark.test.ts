import { describe, expect, test } from "vitest";
import { line2 } from "@/lines/lines";
import { createTrainClock } from "../trainClock";
import { landmarkAt, NAMSAN_X, namsanShare, type Landmark } from "./landmark";
import { createRailway } from "./railway";

const railway = createRailway(line2, createTrainClock(line2));
const [dangsan, jamsil] = railway.rivers;
const tower: Landmark = { river: 1, x: -30, share: 0.13, reach: 1700, gap: 400 };
const bridge: Landmark = { river: 0, x: -38, share: 0.2, reach: 1050, gap: 420, endless: true };

describe("실제 운행", () => {
  test("그 강을 건널 때만 보인다", () => {
    expect(landmarkAt(tower, { track: jamsil.middle, river: null }, railway)).toEqual({ x: -30, visible: true, copies: 1 });
    expect(landmarkAt(tower, { track: dangsan.middle, river: null }, railway).visible).toBe(false);
  });

  test("다리는 끝이 보이지 않게 앞뒤로 이어 붙인다", () => {
    expect(landmarkAt(bridge, { track: dangsan.middle, river: null }, railway).copies).toBe(3);
  });
});

describe("한강 풍경", () => {
  test("고른 강의 명소만 보인다", () => {
    expect(landmarkAt(tower, { track: jamsil.middle, river: 1 }, railway).visible).toBe(true);
    expect(landmarkAt(tower, { track: jamsil.middle, river: 0 }, railway).visible).toBe(false);
  });

  test("오래 달려도 같은 명소가 되풀이해 나타난다", () => {
    for (let track = 0; track < 50_000; track += 777) {
      const { x, copies } = landmarkAt(tower, { track: jamsil.middle + track, river: 1 }, railway);
      expect(Math.abs(x)).toBeLessThanOrEqual(200);
      expect(copies).toBe(3);
    }
  });
});

describe("남산", () => {
  const namsan: Landmark = { river: null, x: NAMSAN_X, share: namsanShare(railway), reach: Infinity, gap: 620, endless: true };
  const at = (track: number) => landmarkAt(namsan, { track, river: null }, railway);

  test("어디서나 보이고, 한 바퀴를 돌아도 끊기지 않는다", () => {
    expect(at(0).visible).toBe(true);
    expect(Math.abs(at(railway.length - 0.001).x - at(0).x) % 620).toBeCloseTo(0, 1);
  });

  test("잠실에서는 롯데월드타워와 겹치지 않는다", () => {
    expect(Math.abs(at(jamsil.middle).x)).toBeGreaterThan(200);
  });
});
