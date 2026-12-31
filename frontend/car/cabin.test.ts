import { describe, expect, test, vi } from "vitest";
import { createCabin, type Cabin, type Rider } from "./cabin";
import { onFloor } from "./floor";
import { seats } from "./layout";
import { lookOf } from "./look";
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

describe("함께 탄 승객", () => {
  const rider = (id: string, rest: Partial<Rider> = {}): Rider => ({ id, x: 0, z: 0, facing: 0, seat: null, ...rest });
  const find = (cabin: Cabin, id: string) => cabin.figures.find((figure) => figure.id === id)!;

  test("타면 보이고 내리면 사라진다", () => {
    const cabin = createCabin({ npcCount: 0 });

    cabin.setRiders([rider("a"), rider("b")]);
    expect(ids(cabin)).toEqual(["me", "a", "b"]);
    cabin.placeRider(rider("c"));
    cabin.removeRider("a");

    expect(ids(cabin)).toEqual(["me", "b", "c"]);
  });

  test("받은 자리까지 순간이동하지 않고 이어서 걷는다", () => {
    const cabin = createCabin({ npcCount: 0 });
    cabin.setRiders([rider("a")]);

    cabin.placeRider(rider("a", { x: 0.5 }));
    cabin.update(0.1);
    expect(find(cabin, "a").x).toBeGreaterThan(0.1);
    expect(find(cabin, "a").x).toBeLessThan(0.4);
    expect(find(cabin, "a").walking).toBeGreaterThan(0);

    run(cabin, 1);
    expect(find(cabin, "a").x).toBeCloseTo(0.5);
    expect(find(cabin, "a").walking).toBeLessThan(0.01);
  });

  test("다시 연결해 목록을 새로 받아도 보이던 승객은 이어진다", () => {
    const cabin = createCabin({ npcCount: 0 });
    cabin.setRiders([rider("a")]);
    const before = find(cabin, "a");

    cabin.setRiders([rider("a", { x: 1 })]);

    expect(find(cabin, "a")).toBe(before);
    expect(before.x).toBe(0);
  });

  test("승객이 앉은 자리의 NPC 는 사라지고, NPC 수를 바꿔도 그 자리는 비운다", () => {
    const cabin = createCabin({ npcCount: 10 });
    const npc = placeNpcs(10).find(({ seat }) => seat !== null)!;

    cabin.setRiders([rider("a", { seat: npc.seat })]);
    run(cabin, 2);
    expect(ids(cabin)).not.toContain(npc.id);
    expect(find(cabin, "a").seated).toBeCloseTo(1);
    expect(find(cabin, "a").z).toBeCloseTo(seats[npc.seat!].z);

    cabin.setNpcCount(10);
    expect(ids(cabin)).not.toContain(npc.id);
  });

  test("숨긴 승객은 보이지 않지만 자리는 차지하고, 풀면 다시 보인다", () => {
    const onSeatTaken = vi.fn();
    const cabin = createCabin({ npcCount: 0, onSeatTaken });
    cabin.hideRiders(new Set(["a"]));
    cabin.setRiders([rider("a", { seat: 3 }), rider("b")]);
    expect(ids(cabin)).toEqual(["me", "b"]);

    cabin.sitAt(3);
    expect(onSeatTaken).toHaveBeenCalledOnce();

    cabin.hideRiders(new Set());
    expect(ids(cabin)).toEqual(["me", "a", "b"]);
  });

  test("승객이 앉은 자리는 누르거나 버튼으로 앉을 수 없다", () => {
    const onSeatTaken = vi.fn();
    const cabin = createCabin({ npcCount: 0, onSeatTaken });
    cabin.toggleSeat();
    run(cabin, 6);
    const nearest = cabin.seat!;
    cabin.toggleSeat();
    cabin.setRiders([rider("a", { seat: nearest })]);

    cabin.tap({ seat: seats[nearest], floor: { x: 0, z: 0 } });
    run(cabin, 6);
    expect(cabin.seat).toBeNull();
    expect(onSeatTaken).toHaveBeenCalledOnce();

    cabin.toggleSeat();
    run(cabin, 6);
    expect(cabin.seat).not.toBeNull();
    expect(cabin.seat).not.toBe(nearest);
  });

  test("동시에 앉아 서버가 거절하면 일어난다", () => {
    const onSeatTaken = vi.fn();
    const cabin = createCabin({ npcCount: 0, onSeatTaken });
    cabin.sitAt(3);
    run(cabin, 12);

    cabin.refuseSeat(3);

    expect(cabin.seat).toBeNull();
    expect(onSeatTaken).toHaveBeenCalledOnce();
  });

  test("서버가 준 번호로 내 모습이 정해지고, 준 자리에 선다", () => {
    const cabin = createCabin({ npcCount: 0 });

    cabin.enter(rider("k3f9", { x: 5, seat: null }));

    expect(cabin.figures[0]).toMatchObject({ id: "k3f9", x: 5, look: lookOf("k3f9") });
  });
});
