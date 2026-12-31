import { describe, expect, test } from "vitest";
import { onFloor } from "./floor";
import { seats, toWorldX } from "./layout";
import { MY_LOOK } from "./look";
import { createWalker, type Walker } from "./walker";

const bench = toWorldX(14.5);
const start = (): Walker => createWalker({ id: "me", look: MY_LOOK, x: bench, z: 0, facing: 0, seat: null });
const run = (walker: Walker, seconds: number, each = () => {}) => {
  for (let i = 0; i < seconds * 60; i++) {
    walker.update(1 / 60);
    each();
  }
};

describe("걷기", () => {
  test("고른 곳까지 걸어가 멈춘다", () => {
    const walker = start();
    walker.walkTo({ x: toWorldX(20), z: 0.5 });
    run(walker, 0.3);
    expect(walker.figure.walking).toBeGreaterThan(0.5);
    expect(walker.goal).not.toBeNull();

    run(walker, 5);

    expect(walker.figure.x).toBeCloseTo(toWorldX(20), 1);
    expect(walker.figure.walking).toBeLessThan(0.05);
    expect(walker.goal).toBeNull();
  });

  test("방향을 누르고 있으면 바닥 안에서만 움직이고, 가던 길은 잊는다", () => {
    const walker = start();
    walker.walkTo({ x: toWorldX(3), z: 0 });
    walker.steer({ x: 1, z: 1 });

    run(walker, 8, () => expect(onFloor(walker.figure)).toBe(true));
    walker.steer(null);
    const { x } = walker.figure;
    run(walker, 1);

    expect(x).toBeGreaterThan(bench);
    expect(walker.figure.x).toBeCloseTo(x);
  });

  test("대각선으로 걸어도 더 빠르지 않다", () => {
    const straight = start(), diagonal = start();
    straight.steer({ x: 1, z: 0 });
    diagonal.steer({ x: 1, z: 1 });
    straight.update(0.05);
    diagonal.update(0.05);

    const moved = ({ figure }: Walker) => Math.hypot(figure.x - bench, figure.z);
    expect(moved(diagonal)).toBeCloseTo(moved(straight));
  });
});

describe("앉기", () => {
  const seat = seats.findIndex(({ x }) => Math.abs(x - bench) < 1);

  test("자리까지 걸어가서 통로를 보고 앉는다", () => {
    const walker = start();
    walker.sitAt(seat);
    expect(walker.seat).toBeNull();

    run(walker, 4);

    expect(walker.seat).toBe(seat);
    expect(walker.figure.seated).toBeCloseTo(1);
    expect(walker.figure.x).toBeCloseTo(seats[seat].x);
    expect(walker.figure.z).toBeCloseTo(seats[seat].z);
    expect(Math.cos(walker.figure.facing)).toBeCloseTo(-seats[seat].side);
  });

  test("일어서면 의자 앞 통로로 나온다", () => {
    const walker = start();
    walker.sitAt(seat);
    run(walker, 4);

    walker.stand();
    run(walker, 2);

    expect(walker.seat).toBeNull();
    expect(walker.figure.seated).toBeCloseTo(0);
    expect(onFloor(walker.figure)).toBe(true);
  });

  test("앉아 있다가 방향을 누르면 일어나 걷는다", () => {
    const walker = start();
    walker.sitAt(seat);
    run(walker, 4);

    walker.steer({ x: 1, z: 0 });
    run(walker, 2);

    expect(walker.seat).toBeNull();
    expect(walker.figure.x).toBeGreaterThan(seats[seat].x + 1);
    expect(onFloor(walker.figure)).toBe(true);
  });

  test("앉으러 가다가 다른 곳을 고르면 앉지 않는다", () => {
    const walker = start();
    walker.sitAt(seat);
    walker.update(0.05);
    walker.walkTo({ x: toWorldX(20), z: 0 });

    run(walker, 5);

    expect(walker.seat).toBeNull();
  });
});
