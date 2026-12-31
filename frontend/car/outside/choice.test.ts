import { describe, expect, test } from "vitest";
import { choose, DEFAULT_CHOICE, type OutsideChoice } from "./choice";

const from = (choice: Partial<OutsideChoice>): OutsideChoice => ({ ...DEFAULT_CHOICE, ...choice });

describe("한강 행사(PRD FR-0505)", () => {
  test("낮의 실제 운행에서 고르면 한강과 밤으로 바꾼다", () => {
    expect(choose(from({}), { event: "fireworks" }, "day")).toMatchObject({ event: "fireworks", scenery: "dangsan", timeOfDay: "night" });
    expect(choose(from({}), { event: "drones" }, "day")).toMatchObject({ event: "drones", scenery: "jamsil", timeOfDay: "night" });
  });

  test("이미 한강의 노을이면 그대로 둔다", () => {
    const evening = from({ scenery: "jamsil", timeOfDay: "evening" });

    expect(choose(evening, { event: "fireworks" }, "day")).toEqual({ ...evening, event: "fireworks" });
  });

  test("실시간이고 지금이 밤이면 시간대를 바꾸지 않는다", () => {
    expect(choose(from({ scenery: "dangsan" }), { event: "drones" }, "night").timeOfDay).toBe("auto");
  });

  test("낮이나 실제 운행을 고르면 행사를 끈다", () => {
    const show = from({ scenery: "dangsan", timeOfDay: "night", event: "fireworks" });

    expect(choose(show, { timeOfDay: "day" }, "night")).toEqual({ ...show, timeOfDay: "day", event: "none" });
    expect(choose(show, { scenery: "live" }, "night")).toEqual({ ...show, scenery: "live", event: "none" });
    expect(choose(show, { timeOfDay: "auto" }, "morning").event).toBe("none");
  });

  test("다른 한강, 노을, 날씨로 바꾸면 행사가 이어진다", () => {
    const show = from({ scenery: "dangsan", timeOfDay: "night", event: "fireworks" });

    for (const change of [{ scenery: "jamsil" }, { timeOfDay: "evening" }, { weather: "snow" }] as const) {
      expect(choose(show, change, "day")).toEqual({ ...show, ...change });
    }
  });
});
