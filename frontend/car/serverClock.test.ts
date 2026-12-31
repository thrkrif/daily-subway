import { expect, test } from "vitest";
import { createServerClock } from "./serverClock";

test("서버 시각을 받기 전에는 기기 시각을 쓴다", () => {
  expect(createServerClock(() => 5_000).now()).toBe(5_000);
});

test("기기 시계가 틀려도 서버 시각을 따라간다", () => {
  let device = 1_000;
  const clock = createServerClock(() => device);

  clock.sync("1970-01-01T00:01:00Z");
  expect(clock.now()).toBe(60_000);

  device += 2_500;
  expect(clock.now()).toBe(62_500);
});

test("다시 연결하면 새로 받은 시각으로 맞춘다", () => {
  const clock = createServerClock(() => 0);

  clock.sync("1970-01-01T00:01:00Z");
  clock.sync("1970-01-01T00:02:00Z");

  expect(clock.now()).toBe(120_000);
});

test("읽을 수 없는 시각은 무시한다", () => {
  const clock = createServerClock(() => 7);

  clock.sync("오늘");

  expect(clock.now()).toBe(7);
});
