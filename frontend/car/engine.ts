import * as THREE from "three";
import type { LoopLine } from "@/lines/lines";
import type { Cabin } from "./cabin";
import { createCarBody } from "./carBody";
import { watchControls } from "./controls";
import type { Figure } from "./figure";
import type { Spot } from "./floor";
import { createPassengers } from "./passengers";
import { createServerClock, type ServerClock } from "./serverClock";
import { SIGN_FONT } from "./sign";
import { createTrainClock, MAX_SPEED, type TrainState } from "./trainClock";
import { createOrbit, cutawayPose, drag, followPose, hiddenWalls, zoom, type Orbit, type Point, type Pose, type ViewMode } from "./view";

/** 화질. "light" 는 해상도를 낮추고 그림자를 뺀다 */
export type Quality = "high" | "light";

export type Measure = { fps: number; triangles: number; calls: number };

export type CarEngine = {
  setView(view: ViewMode): void;
  setQuality(quality: Quality): void;
  dispose(): void;
};

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  line: LoopLine;
  cabin: Cabin;
  clock?: ServerClock;
  /** 1초마다 화면 속도와 그린 양을 알린다 */
  onMeasure?: (measure: Measure) => void;
};

/** 이 브라우저가 3D 를 그릴 수 있는지. 엔진을 만들기 전에 확인한다 */
export function canDraw3d(): boolean {
  const context = document.createElement("canvas").getContext("webgl2");
  // 브라우저가 동시에 열어 두는 3D 화면의 수에는 한도가 있어 바로 돌려준다
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

const SKY = "#d3eaf6";
const VIEW_CHANGE_SECONDS = 0.8;
const SEAT_HEIGHT = 0.38;

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoint = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) });

export function createCarEngine({ canvas, line, cabin, clock = createServerClock(), onMeasure }: EngineOptions): CarEngine {
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 40, 160);
  const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 300);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const body = createCarBody(lit);
  const passengers = createPassengers(lit);
  const light = createLight();
  const myMark = createMark(0.27, 0.32, "#2fa85a");
  const goalMark = createMark(0.12, 0.17, "#1f7a3f");
  scene.add(body.group, passengers.group, light.group, myMark, goalMark, createGround());

  const trainClock = createTrainClock(line);
  const orbits: Record<ViewMode, Orbit> = { cutaway: createOrbit("cutaway"), follow: createOrbit("follow") };
  let view: ViewMode = "cutaway";
  let drawn: Cabin["figures"] | null = null;
  let direction: Spot | null = null;
  let focusX: number | null = null;
  let pose: Pose | null = null;
  /** 시점을 바꾸는 중이면 이전 자세와 진행 정도(0~1) */
  let change: { from: Pose; progress: number } | null = null;
  let lean = 0;
  let lastSpeed: number | null = null;

  const raycaster = new THREE.Raycaster();
  const stopControls = watchControls(canvas, {
    drag: (dx, dy) => (orbits[view] = drag(view, orbits[view], dx, dy)),
    zoom: (factor) => (orbits[view] = zoom(view, orbits[view], factor)),
    tap(clientX, clientY) {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera);
      const floor = spotAt(raycaster.ray, 0);
      const seat = spotAt(raycaster.ray, SEAT_HEIGHT);
      if (floor && seat) cabin.tap({ seat, floor });
    },
    steer: (next) => (direction = next),
    toggleSeat: cabin.toggleSeat,
  });

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  /** 방향키는 화면을 기준으로 움직인다. 등 뒤 시점은 걷는 쪽으로 천천히 따라 돈다 */
  function steer(dt: number) {
    if (!direction) return cabin.steer(null);
    const yaw = view === "cutaway" ? orbits.cutaway.yaw * 0.35 : orbits.follow.yaw;
    const { x, z } = direction;
    cabin.steer({ x: x * Math.cos(yaw) + z * Math.sin(yaw), z: z * Math.cos(yaw) - x * Math.sin(yaw) });
    if (view !== "follow") return;
    const behind = cabin.figures[0].facing + Math.PI;
    orbits.follow = { ...orbits.follow, yaw: yaw + Math.sin(behind - yaw) * 1.5 * dt };
  }

  function movePassengers(time: number, dt: number) {
    steer(dt);
    cabin.update(dt);
    if (drawn !== cabin.figures) {
      drawn = cabin.figures;
      passengers.setFigures(drawn);
    }
    passengers.pose(time);
    const [me] = drawn;
    myMark.position.set(me.x, 0.012, me.z);
    myMark.visible = me.seated < 0.5;
    goalMark.visible = cabin.goal !== null;
    if (cabin.goal) goalMark.position.set(cabin.goal.x, 0.012, cabin.goal.z);
  }

  function moveCamera(subject: Figure, dt: number) {
    focusX = focusX === null ? subject.x : mix(focusX, subject.x, ease(5, dt));
    pose = view === "cutaway" ? cutawayPose(orbits.cutaway, focusX, camera.aspect) : followPose(orbits.follow, subject, camera.aspect);
    if (change) {
      const { from } = change;
      change.progress = Math.min(1, change.progress + dt / VIEW_CHANGE_SECONDS);
      const t = change.progress ** 2 * (3 - 2 * change.progress);
      pose = { position: mixPoint(from.position, pose.position, t), target: mixPoint(from.target, pose.target, t), fov: mix(from.fov, pose.fov, t) };
      if (t === 1) change = null;
    }
    camera.position.copy(pose.position);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    body.hideWalls(hiddenWalls(camera.position));
    light.follow(pose.target.x);
  }

  function moveTrain(train: TrainState, time: number, dt: number) {
    body.openDoors(train.doors);
    body.setGuide(guideText(train, line.stations));
    const still = reducedMotion.matches;
    const acceleration = still || lastSpeed === null ? 0 : THREE.MathUtils.clamp((train.speed - lastSpeed) / Math.max(dt, 0.004), -3, 3);
    lastSpeed = train.speed;
    lean = mix(lean, -acceleration * 0.09, ease(3, dt));
    body.swingStraps(time, lean, still ? 0 : train.speed / MAX_SPEED);
  }

  let last = performance.now();
  let measuredAt = last;
  let frames = 0;
  renderer.setAnimationLoop((now: number) => {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    moveTrain(trainClock.at(clock.now()), now / 1000, dt);
    movePassengers(now / 1000, dt);
    moveCamera(cabin.figures[0], dt);
    renderer.render(scene, camera);

    frames++;
    if (now - measuredAt >= 1000) {
      const { triangles, calls } = renderer.info.render;
      onMeasure?.({ fps: (frames * 1000) / (now - measuredAt), triangles, calls });
      frames = 0;
      measuredAt = now;
    }
  });

  body.repaintSigns();
  let disposed = false;
  document.fonts.load(`800 40px ${SIGN_FONT}`, "이번 다음 역은 내릴 때는").then(
    () => {
      if (!disposed) body.repaintSigns();
    },
    () => {},
  );

  return {
    setView(next) {
      if (next === view) return;
      view = next;
      if (next === "follow") {
        // 앉아 있으면 등 뒤가 벽이라 비스듬한 앞에서 본다
        const { facing, seated } = cabin.figures[0];
        orbits.follow = createOrbit("follow", seated > 0.5 ? facing + 0.9 - Math.PI : facing);
      }
      if (pose && !reducedMotion.matches) change = { from: pose, progress: 0 };
    },
    setQuality(quality) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, quality === "high" ? 2 : 1.25));
      light.castShadow(quality === "high");
      resize();
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      stopControls();
      disposeScene(scene);
      renderer.dispose();
    },
  };
}

function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

function createLight() {
  const group = new THREE.Group();
  const sun = new THREE.DirectionalLight("#fff3dc", 2.1);
  const width = 28;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -width / 2, right: width / 2, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.mapSize.set(2048, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  group.add(new THREE.HemisphereLight("#ffffff", "#e4dfd6", 2.7), sun, sun.target);
  return {
    group,
    /** 그림자는 보고 있는 곳 둘레에만 만든다. 그림자 한 점 크기로 끊어 옮겨 떨리지 않게 한다 */
    follow(x: number) {
      const texel = width / sun.shadow.mapSize.width;
      const snapped = Math.round(x / texel) * texel;
      sun.position.set(snapped - 5, 9.4, -10.5);
      sun.target.position.set(snapped, 0, 0);
    },
    castShadow(on: boolean) {
      sun.castShadow = on;
    },
  };
}

/** 바닥에 그리는 고리. 내 자리와 걸어가는 곳을 알린다 */
function createMark(inner: number, outer: number, color: string) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
  return new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2), material);
}

/** 그 높이의 평면에서 화면의 점이 가리키는 자리 */
function spotAt(ray: THREE.Ray, height: number): Spot | null {
  return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), new THREE.Vector3());
}

/** 창밖은 T-018 에서 만든다. 그때까지 객차가 떠 보이지 않게 바닥만 둔다 */
function createGround() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#a3b09c" }));
  ground.position.y = -1.56;
  return ground;
}

function guideText({ phase, nextStation, secondsToArrival }: TrainState, stations: readonly string[]) {
  const near = phase === "brake" || phase === "dwell" || secondsToArrival < 12;
  return `${near ? "이번" : "다음"} 역은 ${stations[nextStation]}`;
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.DirectionalLight) object.dispose();
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material, object.userData.material].flat()) {
      material?.map?.dispose();
      material?.dispose();
    }
  });
}
