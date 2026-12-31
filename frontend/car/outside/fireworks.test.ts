import * as THREE from "three";
import { expect, test } from "vitest";
import { hash } from "../random";
import { createFireworks } from "./fireworks";
import type { SkyFrame } from "./sky";
import { stageFor } from "./stage";

const camera = new THREE.PerspectiveCamera(39, 1.6);
const stage = stageFor("cutaway", camera);
const frame = (time: number, still = false): SkyFrame => ({ camera, view: "cutaway", time, dt: 0.1, still, pixelRatio: 1, pixelsPerUnit: 1000 });
const seeded = () => {
  let i = 0;
  return () => hash(i++, 7);
};
const brightness = ({ color }: { color: THREE.Color }) => color.r + color.g + color.b;

test("불씨가 올라간 뒤에 터지고, 쉬지 않고 이어진다", () => {
  const fireworks = createFireworks(seeded());
  const light = Array.from({ length: 300 }, (_, i) => brightness(fireworks.update(frame(100 + i / 10), stage)));

  expect(Math.max(...light.slice(0, 12))).toBeLessThan(1e-6);
  for (let second = 2; second < 27; second += 3) expect(Math.max(...light.slice(second * 10, second * 10 + 30))).toBeGreaterThan(0.1);
});

test("동작 줄이기에서는 활짝 핀 모습으로 멈춘다", () => {
  const fireworks = createFireworks(seeded());
  const first = brightness(fireworks.update(frame(0, true), stage));

  expect(first).toBeGreaterThan(0.1);
  expect(brightness(fireworks.update(frame(5, true), stage))).toBe(first);
});
