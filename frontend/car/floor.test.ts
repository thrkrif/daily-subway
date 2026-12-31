import { describe, expect, test } from "vitest";
import { clampToFloor, onFloor, pathTo, slide, type Spot } from "./floor";
import { GANGWAY, HALF_LENGTH, toWorldX } from "./layout";

const bench = toWorldX(14.5);
const door = toWorldX(11);

describe("걸을 수 있는 바닥", () => {
  test("의자 앞에서는 통로까지만, 문 앞에서는 문 가까이까지 갈 수 있다", () => {
    expect(onFloor({ x: bench, z: 1.6 })).toBe(false);
    expect(onFloor({ x: door, z: 1.6 })).toBe(true);
    expect(onFloor({ x: door, z: 2 })).toBe(false);
  });

  test("바닥 밖의 자리는 가장 가까운 바닥으로 옮긴다", () => {
    for (const spot of [{ x: 99, z: 9 }, { x: -99, z: -9 }, { x: bench, z: 3 }, { x: 0, z: 1 }]) {
      expect(onFloor(clampToFloor(spot))).toBe(true);
    }
    expect(clampToFloor({ x: 99, z: 0 }).x).toBeLessThan(HALF_LENGTH);
  });

  test("벽이나 의자에 비스듬히 부딪히면 따라 미끄러진다", () => {
    const next = slide({ x: bench, z: 1.19 }, 0.1, 0.1);

    expect(next.x).toBeCloseTo(bench + 0.1);
    expect(next.z).toBeLessThan(1.21);
  });

  test("문 앞에 서서 옆으로 가면 의자 안으로 들어가지 않고 멈춘다", () => {
    let spot: Spot = { x: door, z: 1.7 };
    for (let i = 0; i < 100; i++) spot = slide(spot, 0.05, 0);

    expect(onFloor(spot)).toBe(true);
    expect(spot.x).toBeLessThan(toWorldX(12));
  });
});

describe("가는 길", () => {
  const walk = (from: Spot, to: Spot) => {
    let spot = from;
    for (const next of pathTo(from, to)) {
      const steps = Math.ceil(Math.hypot(next.x - spot.x, next.z - spot.z) / 0.05);
      const dx = (next.x - spot.x) / steps, dz = (next.z - spot.z) / steps;
      for (let i = 0; i < steps; i++) {
        spot = { x: spot.x + dx, z: spot.z + dz };
        expect(onFloor(spot), JSON.stringify(spot)).toBe(true);
      }
    }
    return spot;
  };

  test("의자와 벽을 지나지 않고 다른 칸의 문 앞까지 간다", () => {
    const to = { x: toWorldX(30 + 18), z: -1.7 };

    const arrived = walk({ x: door, z: 1.7 }, to);

    expect(arrived.x).toBeCloseTo(to.x);
    expect(arrived.z).toBeCloseTo(to.z);
  });

  test("연결 통로에 서 있다가도 어느 칸으로든 간다", () => {
    const middle = (GANGWAY.from + GANGWAY.to) / 2;

    walk({ x: middle, z: 0.2 }, { x: bench, z: 1.2 });
    walk({ x: middle, z: -0.2 }, { x: toWorldX(44), z: -1.2 });
    walk({ x: bench, z: 1.2 }, { x: middle, z: 0 });
  });
});
