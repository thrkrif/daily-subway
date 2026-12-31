import { describe, expect, test } from "vitest";
import { line2 } from "@/lines/lines";
import { createTrainClock } from "../trainClock";
import { createRailway } from "./railway";
import { createRide } from "./ride";

const clock = createTrainClock(line2);
const railway = createRailway(line2, clock);
const running = clock.at(40_000), stopped = clock.at(95_000);

describe("실제 운행", () => {
  test("열차의 위치와 문을 그대로 따른다", () => {
    const ride = createRide(railway);

    expect(ride.at(running, 0.1, false)).toEqual({ track: running.track, river: null, speed: running.speed, doors: 0 });
    expect(ride.at(stopped, 0.1, false).doors).toBe(1);
  });

  test("동작 줄이기에서는 멈춰 있고, 역에 설 때만 그 역으로 바뀐다", () => {
    const ride = createRide(railway);
    const first = ride.at(running, 0.1, true).track;

    expect(ride.at(clock.at(50_000), 0.1, true).track).toBe(first);
    expect(ride.at(stopped, 0.1, true).track).toBe(stopped.track);
    expect(ride.at(clock.at(130_000), 0.1, true).track).toBe(stopped.track);
    expect(ride.at(running, 0.1, false).track).toBe(running.track);
  });
});

describe("한강 풍경", () => {
  test("고른 강에서 시작해, 열차가 역에 서 있어도 같은 속도로 달리고 문은 닫혀 있다", () => {
    const ride = createRide(railway);
    ride.setScenery("jamsil");
    const before = ride.at(stopped, 0, false);
    const after = ride.at(stopped, 2, false);

    expect(railway.isRiver(before.track)).toBe(true);
    expect(before).toMatchObject({ river: 1, doors: 0 });
    expect(after.track - before.track).toBeCloseTo(before.speed * 2);
  });

  test("동작 줄이기에서는 흐르지 않는다", () => {
    const ride = createRide(railway);
    ride.setScenery("dangsan");

    expect(ride.at(running, 5, true).track).toBe(ride.at(running, 5, true).track);
  });

  test("실제 운행으로 돌아오면 다시 열차를 따른다", () => {
    const ride = createRide(railway);
    ride.setScenery("dangsan");
    ride.setScenery("live");

    expect(ride.at(running, 0.1, false).track).toBe(running.track);
  });
});
