import { describe, expect, test } from "vitest";
import { seats, toWorldX, toWorldZ } from "@/car/layout";
import { readMessage, toMove, toRider } from "./messages";

const passenger = { passengerId: "k3f9", publicId: null, name: "승객 1234", x: 13, y: 9, angle: 90, seat: null, watching: false };

describe("좌표", () => {
  test("서버의 칸 좌표와 각도를 객차 좌표로 바꾼다", () => {
    expect(toRider(passenger)).toEqual({ id: "k3f9", x: toWorldX(13), z: toWorldZ(9), facing: Math.PI / 2, seat: null });
  });

  test("객차 좌표를 서버의 칸 좌표와 0~359 의 각도로 바꾼다", () => {
    expect(toMove({ x: toWorldX(20.5), z: toWorldZ(11), facing: -Math.PI / 2 })).toEqual({ x: 20.5, y: 11, angle: 270 });
    expect(toMove({ x: 0, z: 0, facing: -0.001 }).angle).toBe(0);
    expect(toMove({ x: 0, z: 0, facing: 20 * Math.PI }).angle).toBe(0);
  });

  test("객차 어디에 있어도 서버가 받는 범위를 벗어나지 않는다", () => {
    for (const { x, z } of [...seats, { x: -99, z: -9 }, { x: 99, z: 9 }]) {
      const move = toMove({ x, z, facing: 0 });
      expect(move.x).toBeGreaterThanOrEqual(1);
      expect(move.x).toBeLessThanOrEqual(58);
      expect(move.y).toBeGreaterThanOrEqual(5);
      expect(move.y).toBeLessThanOrEqual(13);
    }
  });
});

test("읽을 수 없는 글은 버린다", () => {
  expect(readMessage('{"type":"pong"}')).toEqual({ type: "pong" });
  expect(readMessage("<html>")).toBeNull();
  expect(readMessage("null")).toBeNull();
  expect(readMessage("[]")).toBeNull();
});
