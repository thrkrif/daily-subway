import { CEILING, HALF_LENGTH, HALF_WIDTH, POLE_Z, roomAt } from "./layout";

/** 비스듬히 내려다보는 시점(기본)과 등 뒤에서 따라가는 시점(PRD FR-0512), 창문 앞에서 밖을 보는 창밖 구경(PRD FR-0511) */
export type ViewMode = "cutaway" | "follow" | "window";

export type Point = { x: number; y: number; z: number };
export type Pose = { position: Point; target: Point; fov: number };

/** 바라보는 방향과 거리. 창밖 구경에서는 정면에서 돌린 각도와 창문까지의 거리다. 끌거나 확대하면 바뀐다 */
export type Orbit = { yaw: number; pitch: number; zoom: number };

/** 보이는 대상. `seated` 는 0(섬)~1(앉음) */
export type Subject = { x: number; z: number; seated: number };

const LIMITS = {
  cutaway: { yaw: 1.15, pitch: [0.1, 1.15], zoom: [0.45, 1.5], speed: [0.005, 0.004] },
  follow: { yaw: Infinity, pitch: [-0.15, 0.75], zoom: [0.5, 1.8], speed: [0.006, 0.004] },
  window: { yaw: 0.95, pitch: [-0.3, 0.32], zoom: [0.32, 1.25], speed: [0.0028, 0.0028] },
} as const;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 은 가로로 넓은 화면, 1 은 휴대폰 세로 화면 */
const tallness = (aspect: number) => clamp((1.25 - aspect) / 0.7, 0, 1);

export function createOrbit(mode: ViewMode, facing = 0): Orbit {
  if (mode === "window") return { yaw: 0, pitch: 0, zoom: 0.86 };
  return mode === "cutaway" ? { yaw: 0.42, pitch: 0.17, zoom: 1 } : { yaw: facing + Math.PI, pitch: 0.2, zoom: 1 };
}

export function drag(mode: ViewMode, orbit: Orbit, dx: number, dy: number): Orbit {
  const { yaw, pitch, speed } = LIMITS[mode];
  return {
    ...orbit,
    yaw: clamp(orbit.yaw - dx * speed[0], -yaw, yaw),
    pitch: clamp(orbit.pitch + dy * speed[1], pitch[0], pitch[1]),
  };
}

export function zoom(mode: ViewMode, orbit: Orbit, factor: number): Orbit {
  const [min, max] = LIMITS[mode].zoom;
  return { ...orbit, zoom: clamp(orbit.zoom * factor, min, max) };
}

const direction = ({ yaw, pitch }: Orbit): Point => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: Math.cos(yaw) * Math.cos(pitch),
});

const along = (from: Point, dir: Point, distance: number): Point => ({
  x: from.x + dir.x * distance,
  y: from.y + dir.y * distance,
  z: from.z + dir.z * distance,
});

export function cutawayPose(orbit: Orbit, focusX: number, aspect: number): Pose {
  const tall = tallness(aspect);
  const fov = mix(39, 48, tall);
  const visibleWidth = mix(12.5, 5.3, tall);
  const distance = clamp(visibleWidth / (2 * Math.tan((fov * Math.PI) / 360) * aspect), 9, 22) * orbit.zoom;
  const limit = HALF_LENGTH - mix(4.6, 1.4, tall);
  const target = { x: clamp(focusX, -limit, limit), y: mix(1.95, 1.8, tall), z: 0 };
  return { position: along(target, direction(orbit), distance), target, fov };
}

/** 벽 쪽으로 물러날 틈이 모자라면 카메라를 옆이나 앞으로 돌린다. 그대로 두면 머리 속으로 들어간다 */
function turnFromWall(dir: Point, z: number, side: number): Point {
  const wall = Math.sign(dir.z);
  const lack = clamp((0.9 - (side - wall * z)) / 0.9, 0, 1);
  const outward = Math.min(Math.abs(dir.z), mix(1, -0.3, lack));
  const length = Math.hypot(dir.x, dir.y, outward);
  return { x: dir.x / length, y: dir.y / length, z: (wall * outward) / length };
}

export function followPose(orbit: Orbit, subject: Subject, aspect: number): Pose {
  const target = { x: subject.x, y: mix(1.08, 0.98, subject.seated), z: subject.z };
  const room = roomAt(subject.x);
  // 통로에서는 기둥이 나와 카메라 사이에 끼지 않게 그 안쪽까지만 물러난다
  const aisle = POLE_Z - 0.15;
  const side = Math.min(room.halfWidth - 0.2, Math.abs(subject.z) < aisle ? aisle : Infinity);
  const dir = turnFromWall(direction(orbit), subject.z, side);
  // 벽, 바닥, 천장에 닿기 전까지만 물러난다
  const reach = (from: number, step: number, min: number, max: number) =>
    Math.abs(step) < 1e-4 ? Infinity : Math.max(0, ((step > 0 ? max : min) - from) / step);
  const distance = Math.min(
    2.9 * orbit.zoom,
    reach(target.x, dir.x, room.from + 0.2, room.to - 0.2),
    reach(target.z, dir.z, -side, side),
    reach(target.y, dir.y, 0.2, CEILING - 0.15),
  );
  return { position: along(target, dir, Math.max(0.05, distance)), target, fov: mix(58, 70, tallness(aspect)) };
}

/** 창문 앞에 다가가 밖을 본다. `windowX` 는 보고 있는 창문의 한가운데 */
export function windowPose({ yaw, pitch, zoom }: Orbit, windowX: number, aspect: number): Pose {
  // 옆을 볼수록 반대쪽으로 물러나 창틀에 덜 가린다
  const position = { x: windowX - Math.sin(yaw) * 0.5, y: 1.42, z: -HALF_WIDTH + 1.25 * zoom };
  const ahead = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
  return { position, target: along(position, ahead, 1), fov: mix(50, 62, tallness(aspect)) };
}

/** 창밖을 볼 때 창문을 가리는 자리인지 */
export const blocksWindow = ({ x, z }: { x: number; z: number }, windowX: number) => z < 0.6 && Math.abs(x - windowX) < 2.9;

export type WallKey = "near" | "far" | "left" | "right" | "top";

/** 카메라와 객차 안 사이를 가리는 벽 */
export function hiddenWalls({ x, y, z }: Point): Record<WallKey, boolean> {
  const margin = 0.05;
  return {
    near: z > HALF_WIDTH - margin,
    far: z < -HALF_WIDTH + margin,
    left: x < -HALF_LENGTH + margin,
    right: x > HALF_LENGTH - margin,
    top: y > CEILING - margin,
  };
}
