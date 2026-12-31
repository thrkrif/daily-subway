import { describe, expect, test } from "vitest";
import { CEILING, HALF_LENGTH, HALF_WIDTH, HEADER, POLE_Z, toWorldX, windowsNear } from "./layout";
import { createOrbit, cutawayPose, drag, followPose, hiddenWalls, windowPose, zoom } from "./view";

const me = { x: toWorldX(13), z: 0, seated: 0 };

describe("비스듬한 시점", () => {
  test("가까운 쪽 벽 밖에서 내려다본다", () => {
    const { position } = cutawayPose(createOrbit("cutaway"), me.x, 16 / 9);

    expect(position.z).toBeGreaterThan(HALF_WIDTH);
    expect(position.y).toBeGreaterThan(CEILING);
  });

  test("세로 화면에서는 더 좁은 범위를 크게 본다", () => {
    const wide = cutawayPose(createOrbit("cutaway"), me.x, 16 / 9);
    const tall = cutawayPose(createOrbit("cutaway"), me.x, 9 / 19);

    expect(tall.fov).toBeGreaterThan(wide.fov);
  });

  test("끝에 서도 화면이 객차 밖으로 쏠리지 않는다", () => {
    expect(cutawayPose(createOrbit("cutaway"), HALF_LENGTH, 16 / 9).target.x).toBeLessThan(HALF_LENGTH - 3);
  });
});

describe("등 뒤 시점", () => {
  test.each([
    ["앞 칸", toWorldX(2), 1.1],
    ["앞 칸의 통로 쪽 끝", toWorldX(27), -1.1],
    ["연결 통로", 0, 0],
    ["뒤 칸의 끝", toWorldX(57), 0],
  ])("%s에서 어느 쪽을 봐도 벽을 뚫지 않는다", (_, x, z) => {
    for (let yaw = 0; yaw < Math.PI * 2; yaw += 0.3) {
      for (const pitch of [-0.15, 0.2, 0.75]) {
        const { position } = followPose({ yaw, pitch, zoom: 1.8 }, { x, z, seated: 0 }, 1.5);

        expect(Math.abs(position.x)).toBeLessThan(HALF_LENGTH);
        expect(Math.abs(position.z)).toBeLessThan(HALF_WIDTH);
        expect(position.y).toBeGreaterThan(0);
        expect(position.y).toBeLessThan(CEILING);
      }
    }
  });
});

test("통로에 서 있으면 등 뒤의 카메라가 의자 옆 기둥 뒤로 넘어가지 않는다", () => {
  for (const yaw of [0, 0.5, Math.PI, 3.6]) {
    const { position } = followPose({ yaw, pitch: 0.2, zoom: 1.8 }, me, 16 / 9);

    expect(Math.abs(position.z)).toBeLessThan(POLE_Z);
  }
});

test("앉아서 올려다보거나 내려다봐도 창문 위로 기울어 나온 면을 뚫지 않는다", () => {
  for (const z of [1.72, -1.72, 1.2]) {
    for (let yaw = 0; yaw < 6.3; yaw += 0.1) {
      for (const pitch of [0.2, 0.5, 0.75]) {
        const { position } = followPose({ yaw, pitch, zoom: 1.8 }, { x: toWorldX(14), z, seated: 1 }, 1.5);

        const rise = Math.max(0, (position.y - HEADER.bottom) / (CEILING - HEADER.bottom));
        const depth = position.y < HEADER.bottom ? 0 : HEADER.bottomDepth + (HEADER.topDepth - HEADER.bottomDepth) * rise;
        expect(HALF_WIDTH - Math.abs(position.z), `z ${z}, yaw ${yaw}, pitch ${pitch}`).toBeGreaterThan(depth + 0.05);
      }
    }
  }
});

test("벽이나 의자에 붙어 있어도 카메라가 머리 속으로 들어가지 않는다", () => {
  for (const z of [0, 0.4, 0.8, 1.2, -1.2, 1.72, -1.72]) {
    for (let yaw = 0; yaw < 6.3; yaw += 0.1) {
      const { position, target } = followPose({ yaw, pitch: 0.2, zoom: 1 }, { x: toWorldX(11), z, seated: 0 }, 16 / 9);

      const distance = Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z);
      expect(distance, `z ${z}, yaw ${yaw}`).toBeGreaterThan(0.45);
    }
  }
});

test("끌어서 둘러봐도 바닥 아래나 반대편 벽 뒤로 넘어가지 않는다", () => {
  let orbit = createOrbit("cutaway");
  for (let i = 0; i < 100; i++) orbit = drag("cutaway", orbit, 40, 40);

  const { position } = cutawayPose(orbit, me.x, 1.5);
  expect(position.z).toBeGreaterThan(0);
  expect(position.y).toBeGreaterThan(0);
});

test("확대와 축소에는 끝이 있다", () => {
  let orbit = createOrbit("follow");
  for (let i = 0; i < 100; i++) orbit = zoom("follow", orbit, 0.8);
  expect(orbit.zoom).toBeCloseTo(0.5);
});

test("카메라가 밖에 있는 쪽의 벽만 감춘다", () => {
  expect(hiddenWalls({ x: 0, y: 5, z: 12 })).toEqual({ near: true, far: false, left: false, right: false, top: true });
  expect(Object.values(hiddenWalls({ x: 3, y: 1.5, z: 0 })).some(Boolean)).toBe(false);
});

describe("창밖 구경", () => {
  test("같은 칸의 큰 창문 셋을 왼쪽부터 준다", () => {
    expect(windowsNear(toWorldX(13))).toEqual([7.5, 14.5, 21.5].map(toWorldX));
    expect(windowsNear(toWorldX(40))).toEqual([37.5, 44.5, 51.5].map(toWorldX));
  });

  test("아무리 둘러보고 확대해도 객차 안에서 먼 쪽 창을 본다", () => {
    for (const dx of [-5000, 0, 5000]) for (const factor of [0.01, 1, 100]) {
      const orbit = zoom("window", drag("window", createOrbit("window"), dx, dx), factor);
      const { position, target } = windowPose(orbit, windowsNear(0)[1], 0.5);

      expect(Object.values(hiddenWalls(position))).not.toContain(true);
      expect(target.z).toBeLessThan(position.z);
    }
  });
});
