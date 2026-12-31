import { describe, expect, test } from "vitest";
import { BENCHES, CAR_TILES, HALF_LENGTH, HALF_WIDTH, carNumberAt, roomAt, seatAt, seatSpot, seats, toTileX, toTileY, toWorldX, toWorldZ } from "./layout";

test("칸 좌표와 3D 좌표를 오가도 같은 자리다", () => {
  expect(toTileX(toWorldX(13))).toBeCloseTo(13);
  expect(toTileY(toWorldZ(9))).toBeCloseTo(9);
});

test("두 칸의 한가운데가 3D 의 원점이고, 바닥의 폭은 벽 사이다", () => {
  expect(toWorldX(29.5)).toBeCloseTo(0);
  expect([toWorldZ(5), toWorldZ(13)]).toEqual([-HALF_WIDTH, HALF_WIDTH]);
});

describe("자리", () => {
  test("칸마다 38개씩 76개이고 겹치지 않는다", () => {
    expect(CAR_TILES.length * 2 * BENCHES.reduce((n, b) => n + b.width, 0)).toBe(76);
    expect(seats).toHaveLength(76);
    expect(new Set(seats.map((s) => `${s.x},${s.side}`)).size).toBe(76);
  });

  test("번호는 앞 칸부터, 의자마다 먼 쪽 다음 가까운 쪽 차례다", () => {
    expect(seats.slice(0, 5).map((s) => [Math.floor(toTileX(s.x)), s.side])).toEqual([[1, -1], [2, -1], [1, 1], [2, 1], [5, -1]]);
    expect(toTileX(seats[38].x)).toBeCloseTo(31.5);
  });

  test("모두 객차 안에 있다", () => {
    for (const seat of seats) {
      expect(Math.abs(seat.x)).toBeLessThan(HALF_LENGTH);
      expect(Math.abs(seat.z)).toBeLessThan(HALF_WIDTH);
    }
  });
});

describe("누른 곳의 자리", () => {
  const seat = seats.findIndex((one) => one.side === -1);
  const { x } = seats[seat];
  /** 비스듬히 위에서 안쪽 벽의 그 높이를 누른다 */
  const press = (height: number) => {
    const spot = seatSpot({ x, y: height + 3, z: 4 }, { x: 0, y: -3, z: -HALF_WIDTH - 4 });
    return spot && seatAt(spot.x, spot.z);
  };

  test("방석과 등받이 모두 그 자리다", () => {
    expect(seatSpot({ x, y: 3, z: 0 }, { x: 0, y: -1, z: 0 })).toEqual({ x, z: 0 });
    expect(press(0.6)).toBe(seat);
  });

  test("등받이보다 높은 창문은 자리가 아니다", () => {
    expect(press(1.2)).toBeNull();
  });
});

test("몇 호차인지 알고, 연결 통로는 어느 칸도 아니다", () => {
  expect([-8, 0, 8].map(carNumberAt)).toEqual([1, null, 2]);
});

test("서 있는 곳이 어느 칸인지, 연결 통로인지 안다", () => {
  expect(roomAt(toWorldX(13)).to).toBeCloseTo(toWorldX(28));
  expect(roomAt(toWorldX(43)).from).toBeCloseTo(toWorldX(31));
  expect(roomAt(0).halfWidth).toBeLessThan(HALF_WIDTH);
});
