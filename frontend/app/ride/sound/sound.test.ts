import { describe, expect, test } from "vitest";
import { hash } from "@/car/random";
import { createJoints } from "./joints";
import { clashes, createPianist } from "./piano";

const seeded = () => {
  let i = 0;
  return () => hash(i++, 3);
};

describe("잔잔한 피아노", () => {
  const nextBar = createPianist(seeded());
  const bars = Array.from({ length: 200 }, nextBar);

  test("쉬지 않고 이어지고, 마디마다 낮은음으로 시작한다", () => {
    for (const { notes, seconds } of bars) {
      expect(seconds).toBeGreaterThanOrEqual(4);
      expect(notes[0]).toMatchObject({ at: 0 });
      for (const { at, velocity } of notes) {
        expect(at).toBeLessThan(seconds);
        expect(velocity).toBeLessThan(0.6);
      }
    }
  });

  test("가락이 그 마디의 화음과 부딪히지 않는다", () => {
    for (const { notes } of bars) {
      const melody = notes.filter(({ midi, velocity }) => midi >= 65 && velocity >= 0.34).map(({ midi }) => midi);
      const chord = notes.filter(({ midi }) => midi < 65).map(({ midi }) => midi);

      for (const midi of melody) expect(clashes(midi, chord)).toBe(false);
    }
  });
});

describe("레일 이음매", () => {
  const ride = (speed: number, seconds: number) => {
    const advance = createJoints();
    return Array.from({ length: seconds * 60 }, () => advance(speed, 1 / 60)).filter((thumps) => thumps.length);
  };

  test("빨리 달릴수록 자주, 크게 덜컹거린다", () => {
    const fast = ride(1, 60), slow = ride(0.5, 60);

    expect(fast.length).toBeGreaterThan(slow.length * 1.8);
    expect(fast[0][1].strength).toBeGreaterThan(slow[0][1].strength);
    expect(fast[0]).toHaveLength(4);
  });

  test("서 있으면 조용하다", () => {
    expect(ride(0, 60)).toEqual([]);
  });
});
