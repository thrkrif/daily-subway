import { describe, expect, test } from "vitest";
import { line2 } from "@/lines/lines";
import { createTrainClock, DWELL_SECONDS, MAX_SPEED } from "./trainClock";

const clock = createTrainClock(line2);
const at = (seconds: number) => clock.at(seconds * 1000);
const station = (index: number) => line2.stations[index];

describe("한 바퀴", () => {
  test("역간 소요시간과 정차 시간의 합이다", () => {
    const run = Object.values(line2.run).reduce((a, b) => a + b, 0);

    expect(clock.loopSeconds).toBe(run + 43 * DWELL_SECONDS);
  });

  test("한 바퀴 뒤에는 같은 상태로 돌아온다", () => {
    for (const s of [0, 3, 50, 88, 95, 1234, clock.loopSeconds - 1]) {
      expect(at(s + clock.loopSeconds * 7)).toEqual(at(s));
    }
  });

  test("같은 시각이면 시계를 따로 만들어도 같은 값이다", () => {
    const now = Date.parse("2026-12-31T00:10:00Z");

    expect(createTrainClock(line2).at(now)).toEqual(clock.at(now));
  });
});

describe("역 사이", () => {
  // 영등포구청 → 당산은 90초
  test.each([
    [0, "depart", 0],
    [4, "run", MAX_SPEED],
    [84.9, "run", MAX_SPEED],
    [85, "brake", MAX_SPEED],
    [90, "dwell", 0],
    [109.9, "dwell", 0],
  ])("%s초에는 %s", (seconds, phase, speed) => {
    const train = at(seconds);

    expect(station(train.nextStation)).toBe("당산");
    expect(train.phase).toBe(phase);
    expect(train.speed).toBeCloseTo(speed);
  });

  test("정차가 끝나면 다음 역으로 떠난다", () => {
    const train = at(90 + DWELL_SECONDS);

    expect(train.phase).toBe("depart");
    expect(station(train.nextStation)).toBe("합정");
    expect(train.secondsToArrival).toBe(150);
  });

  test("마지막 구간은 첫 역으로 이어진다", () => {
    expect(station(at(clock.loopSeconds - 1).nextStation)).toBe("영등포구청");
    expect(station(at(clock.loopSeconds).nextStation)).toBe("당산");
  });
});

test("한 바퀴를 넘어가는 순간에도 위치가 튀지 않는다", () => {
  const step = 0.5;
  let before = at(0).track;
  for (let s = step; s <= clock.loopSeconds + 10; s += step) {
    const now = at(s).track;
    const moved = (now - before + clock.loopLength) % clock.loopLength;
    // 부동소수점 오차로 아주 조금 뒤로 간 값은 0 으로 본다
    expect(moved > clock.loopLength - 1e-6 ? 0 : moved).toBeLessThanOrEqual(MAX_SPEED * step + 1e-6);
    before = now;
  }
});

test("문은 멈춘 동안에만 열리고, 떠나기 전에 닫힌다", () => {
  expect(at(50).doors).toBe(0);
  expect(at(90).doors).toBe(0);
  expect(at(100).doors).toBe(1);
  expect(at(109.5).doors).toBe(0);
});
