import { describe, expect, test } from "vitest";
import { line2 } from "@/lines/lines";
import { createTrainClock } from "../trainClock";
import { createRailway } from "./railway";

const clock = createTrainClock(line2);
const railway = createRailway(line2, clock);
const track = (name: string) => clock.stationTracks[line2.stations.indexOf(name)];
const between = (from: string, to: string) => (track(from) + track(to)) / 2;

describe("한강", () => {
  test("당산과 합정, 강변과 잠실나루 사이에만 있다", () => {
    expect(railway.isRiver(between("당산", "합정"))).toBe(true);
    expect(railway.isRiver(between("강변", "잠실나루"))).toBe(true);
    expect(railway.isRiver(between("신촌", "이대"))).toBe(false);
  });

  test("역 둘레는 땅이다", () => {
    for (const at of clock.stationTracks) {
      for (const near of [-60, 0, 60]) expect(railway.isRiver(at + near)).toBe(false);
    }
  });
});

test("역까지의 거리는 한 바퀴를 넘어가도 가까운 쪽으로 잰다", () => {
  expect(railway.distance(0, 10)).toBeCloseTo(10);
  expect(railway.distance(railway.length - 5, 10)).toBeCloseTo(15);
  expect(railway.distance(5, railway.length - 5)).toBeCloseTo(-10);
});
