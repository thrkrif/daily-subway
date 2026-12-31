import { describe, expect, test, vi } from "vitest";
import { createCabin, type Cabin } from "./cabin";
import { onFloor } from "./floor";
import { seats } from "./layout";
import { placeNpcs } from "./npc";

const run = (cabin: Cabin, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) cabin.update(1 / 30);
};
const ids = (cabin: Cabin) => cabin.figures.map(({ id }) => id);

describe("NPC", () => {
  test("수를 바꾸면 바로 그만큼 보이고 나는 그대로 있다", () => {
    const cabin = createCabin({ npcCount: 10 });
    const me = cabin.figures[0];
    expect(cabin.figures).toHaveLength(11);

    cabin.setNpcCount(20);
    expect(cabin.figures).toHaveLength(21);
    cabin.setNpcCount(0);

    expect(cabin.figures).toEqual([me]);
  });

  test("선 NPC 가운데 일부는 바닥 안에서 돌아다닌다", () => {
    const cabin = createCabin({ npcCount: 20 });
    const before = cabin.figures.map(({ x }) => x);

    run(cabin, 40);

    const moved = cabin.figures.filter(({ x }, i) => Math.abs(x - before[i]) > 0.1);
    expect(moved.length).toBeGreaterThan(0);
    for (const figure of moved) expect(onFloor(figure)).toBe(true);
  });

  test("내가 NPC 의 자리에 앉으면 그 NPC 는 사라지고, 일어나도 돌아오지 않는다", () => {
    const cabin = createCabin({ npcCount: 10 });
    const npc = placeNpcs(10).find(({ seat }) => seat !== null);
    if (!npc || npc.seat === null) throw new Error("앉은 NPC 가 있어야 한다");

    cabin.sitAt(npc.seat);
    expect(ids(cabin)).toContain(npc.id);
    run(cabin, 25);
    expect(cabin.seat).toBe(npc.seat);
    expect(ids(cabin)).not.toContain(npc.id);

    cabin.toggleSeat();
    run(cabin, 2);
    expect(ids(cabin)).not.toContain(npc.id);
  });
});

describe("앉기 버튼", () => {
  test("NPC 가 없는 가장 가까운 자리에 앉고, 다시 누르면 일어난다", () => {
    const onSeatChange = vi.fn();
    const cabin = createCabin({ npcCount: 20, onSeatChange });
    const taken = placeNpcs(20).map(({ seat }) => seat);

    cabin.toggleSeat();
    run(cabin, 6);
    expect(cabin.seat).not.toBeNull();
    expect(taken).not.toContain(cabin.seat);
    expect(onSeatChange).toHaveBeenLastCalledWith(cabin.seat);

    cabin.toggleSeat();
    run(cabin, 1);
    expect(cabin.seat).toBeNull();
    expect(onSeatChange).toHaveBeenLastCalledWith(null);
    expect(onSeatChange).toHaveBeenCalledTimes(2);
  });

  test("누른 곳이 의자면 앉고 바닥이면 걷는다", () => {
    const cabin = createCabin({ npcCount: 0 });
    const { x, z } = seats[20];

    cabin.tap({ seat: { x: x + 0.1, z }, floor: { x, z: z + 1 } });
    run(cabin, 15);
    expect(cabin.seat).toBe(20);

    cabin.tap({ seat: { x, z: 0 }, floor: { x, z: 0 } });
    run(cabin, 3);
    expect(cabin.seat).toBeNull();
    expect(cabin.figures[0].z).toBeCloseTo(0, 1);
  });
});
