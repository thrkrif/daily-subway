import { expect, test } from "vitest";
import { createSlots } from "./slots";

const LOOP = 1000;
const slots = createSlots(LOOP, 7, 50);
/** 그 위치에서 보이는 칸의 번호와, 열차에서 본 거리 */
const visible = (track: number) => {
  const { first, offset } = slots.at(track);
  return Array.from({ length: slots.count }, (_, i) => ({ index: slots.indexOf(first + i), x: offset + i * slots.size }));
};

test("보이는 범위를 빈틈없이 채운다", () => {
  for (const track of [0, 3.3, 499, 999.9]) {
    const xs = visible(track).map(({ x }) => x);
    expect(xs[0]).toBeGreaterThanOrEqual(-50);
    expect(xs[0]).toBeLessThan(-50 + slots.size);
    expect(xs.at(-1)).toBeGreaterThan(50 - slots.size);
  }
});

test("열차가 나아간 만큼 같은 칸이 뒤로 간다", () => {
  const before = visible(300).find(({ index }) => index === 43)!;
  const after = visible(302).find(({ index }) => index === 43)!;

  expect(before.x - after.x).toBeCloseTo(2);
});

test("한 바퀴를 돌아 처음으로 돌아와도 같은 칸이 같은 자리에 있다", () => {
  const end = visible(LOOP), start = visible(0);

  expect(end.map(({ index }) => index)).toEqual(start.map(({ index }) => index));
  end.forEach(({ x }, i) => expect(x).toBeCloseTo(start[i].x));
});
