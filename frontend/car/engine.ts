import * as THREE from "three";
import type { LoopLine } from "@/lines/lines";
import type { Cabin } from "./cabin";
import { createCarBody, DOOR_TRAVEL } from "./carBody";
import { watchControls } from "./controls";
import type { Figure } from "./figure";
import type { Spot } from "./floor";
import { stationSign } from "./guide";
import { createInsideMaterials } from "./insideMaterial";
import { seatSpot, windowsNear } from "./layout";
import { createLight } from "./light";
import { createOutside } from "./outside/outside";
import { DEFAULT_CHOICE, isDark, type OutsideChoice } from "./outside/choice";
import { phaseAt, type Phase } from "./outside/phase";
import { createRailway } from "./outside/railway";
import { createRide, type RideState } from "./outside/ride";
import { paletteFor } from "./outside/weather";
import { createPassengers } from "./passengers";
import type { ServerClock } from "./serverClock";
import { SIGN_FONT } from "./sign";
import { createTrainClock, MAX_SPEED } from "./trainClock";
import { blocksWindow, createOrbit, cutawayPose, drag, followPose, hiddenWalls, windowPose, zoom, type Orbit, type Point, type Pose, type ViewMode } from "./view";
import { createWindowFilm } from "./windowFilm";

/** 화질. "light" 는 해상도를 낮추고 그림자를 뺀다 */
export type Quality = "high" | "light";

export type Measure = { fps: number; triangles: number; calls: number };

export type CarEngine = {
  setView(view: ViewMode): void;
  /** 창밖 구경에서 옆 창문으로 옮긴다. 끝에서는 반대쪽 끝으로 간다. 1 은 오른쪽, -1 은 왼쪽 */
  moveWindow(step: 1 | -1): void;
  setQuality(quality: Quality): void;
  setOutside(choice: OutsideChoice): void;
  /** 그 승객의 머리 위가 화면의 어디인지(픽셀). 화면 밖이거나 창밖을 보는 중이면 null */
  above(id: string): { x: number; y: number; distance: number } | null;
  dispose(): void;
};

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  line: LoopLine;
  cabin: Cabin;
  clock: ServerClock;
  /** 첫 화면을 그렸다. 그 전에는 빈 화면이다 */
  onReady?: () => void;
  /** 1초마다 화면 속도와 그린 양을 알린다 */
  onMeasure?: (measure: Measure) => void;
  /** 화면을 그릴 때마다 열차의 속도(가장 빠를 때가 1)와 다리 위인지를 알린다. 소리를 맞출 때 쓴다 */
  onRide?: (speed: number, onBridge: boolean, dt: number) => void;
};

/** 이 브라우저가 3D 를 그릴 수 있는지. 엔진을 만들기 전에 확인한다 */
export function canDraw3d(): boolean {
  const context = document.createElement("canvas").getContext("webgl2");
  // 브라우저가 동시에 열어 두는 3D 화면의 수에는 한도가 있어 바로 돌려준다
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

const VIEW_CHANGE_SECONDS = 0.8;
/** 머리 위의 높이. 이름표가 여기에 달린다 */
const HEAD_TOP = 1.5;
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0));

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoint = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) });

export function createCarEngine({ canvas, line, cabin, clock, onReady, onMeasure, onRide }: EngineOptions): CarEngine {
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const fog = new THREE.Fog("#ffffff", 110, 560);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 700);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const inside = createInsideMaterials();
  const windowFilm = createWindowFilm();
  const body = createCarBody(inside, windowFilm.material);
  const passengers = createPassengers(inside);
  const light = createLight();
  const myMark = createMark(0.27, 0.32, "#2fa85a");
  const goalMark = createMark(0.12, 0.17, "#1f7a3f");
  const trainClock = createTrainClock(line);
  const railway = createRailway(line, trainClock);
  const ride = createRide(railway);
  const outside = createOutside({ line, clock: trainClock, railway, doorTravel: DOOR_TRAVEL });
  scene.add(outside.group, body.group, passengers.group, light.group, myMark, goalMark);

  const orbits: Record<ViewMode, Orbit> = { cutaway: createOrbit("cutaway"), follow: createOrbit("follow"), window: createOrbit("window") };
  /** 창밖 구경: 고른 창문의 차례와, 그 창문을 따라가는 카메라의 자리 */
  let windows = windowsNear(0), windowIndex = 0, windowX = 0;
  let view: ViewMode = "cutaway";
  let drawn: Cabin["figures"] | null = null;
  let direction: Spot | null = null;
  let focusX: number | null = null;
  let pose: Pose | null = null;
  /** 시점을 바꾸는 중이면 이전 자세와 진행 정도(0~1) */
  let change: { from: Pose; progress: number } | null = null;
  let lean = 0;
  let lastSpeed: number | null = null;
  let outsideChoice = DEFAULT_CHOICE;
  /** 지금 칠해 둔 시간대와 날씨 */
  let painted = "";

  const raycaster = new THREE.Raycaster();
  const stopControls = watchControls(canvas, {
    drag: (dx, dy) => (orbits[view] = drag(view, orbits[view], dx, dy)),
    zoom: (factor) => (orbits[view] = zoom(view, orbits[view], factor)),
    tap(clientX, clientY) {
      if (view === "window") return;
      const { left, top, width, height } = canvas.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera);
      const floor = raycaster.ray.intersectPlane(FLOOR, new THREE.Vector3());
      const seat = seatSpot(raycaster.ray.origin, raycaster.ray.direction);
      if (floor && seat) cabin.tap({ seat, floor });
    },
    steer(next) {
      // 창밖을 보는 동안에는 걷지 않고 창문을 옮긴다. 내 모습은 그대로 있는다
      if (view === "window" && next?.x && !direction?.x) moveWindow(next.x > 0 ? 1 : -1);
      direction = next;
    },
    toggleSeat() {
      if (view !== "window") cabin.toggleSeat();
    },
  });

  function moveWindow(step: 1 | -1) {
    windowIndex = (windowIndex + step + windows.length) % windows.length;
  }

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
    if (!direction || view === "window") return cabin.steer(null);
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
    // 창문 앞으로 다가간 뒤에는 창을 가리는 승객을 그리지 않는다
    const atWindow = view === "window" && (change === null || change.progress > 0.45);
    passengers.pose(time, atWindow ? (figure) => blocksWindow(figure, windowX) : undefined);
    const [me] = drawn;
    myMark.position.set(me.x, 0.012, me.z);
    myMark.visible = me.seated < 0.5 && view !== "window";
    goalMark.visible = cabin.goal !== null;
    if (cabin.goal) goalMark.position.set(cabin.goal.x, 0.012, cabin.goal.z);
  }

  function poseFor(mode: ViewMode, x: number, subject: Figure): Pose {
    if (mode === "window") return windowPose(orbits.window, windowX, camera.aspect);
    return mode === "cutaway" ? cutawayPose(orbits.cutaway, x, camera.aspect) : followPose(orbits.follow, subject, camera.aspect);
  }

  function moveCamera(subject: Figure, dt: number) {
    focusX = focusX === null ? subject.x : mix(focusX, subject.x, ease(5, dt));
    windowX = reducedMotion.matches ? windows[windowIndex] : mix(windowX, windows[windowIndex], ease(5, dt));
    pose = poseFor(view, focusX, subject);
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

  function moveTrain({ speed, doors }: RideState, time: number, dt: number) {
    body.openDoors(doors);
    const still = reducedMotion.matches;
    const acceleration = still || lastSpeed === null ? 0 : THREE.MathUtils.clamp((speed - lastSpeed) / Math.max(dt, 0.004), -3, 3);
    lastSpeed = speed;
    lean = mix(lean, -acceleration * 0.09, ease(3, dt));
    body.swingStraps(time, lean, still ? 0 : speed / MAX_SPEED);
    if (!still) windowFilm.update(speed, dt);
  }

  let dark = false;
  /** 시간대나 날씨가 바뀌었으면 색을 다시 칠한다 */
  function paint(phase: Phase) {
    const { weather } = outsideChoice;
    if (painted === phase + weather) return;
    painted = phase + weather;
    dark = isDark(phase);
    const palette = paletteFor(phase, weather);
    outside.setPalette(phase, palette);
    light.setPalette(palette);
    body.setGlass(palette.glass);
    inside.setWindowLight(palette.sky.low, dark ? 0.5 : 1.15);
    windowFilm.set(palette.falling);
    fog.color.set(palette.sky.low);
    fog.near = palette.fog.near;
    fog.far = palette.fog.far;
  }

  function moveOutside(state: RideState, nextStation: number, time: number, dt: number) {
    const still = reducedMotion.matches;
    const flash = outside.update(state, nextStation, dark ? outsideChoice.event : "none", {
      camera, view, time: still ? 0 : time, dt, still,
      pixelRatio: renderer.getPixelRatio(),
      pixelsPerUnit: canvas.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)),
    });
    light.setFlash(flash && flash.color);
    light.setSunlight(outside.sunlight(state), dt);
  }

  const phaseNow = (epoch: number) => (outsideChoice.timeOfDay === "auto" ? phaseAt(epoch) : outsideChoice.timeOfDay);

  let last = performance.now();
  let measuredAt = last;
  let frames = 0;
  function draw(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    const epoch = clock.now();
    const train = trainClock.at(epoch);
    paint(phaseNow(epoch));
    const state = ride.at(train, dt, reducedMotion.matches);
    // 한강 풍경을 골라도 역 안내는 실제 열차를 따른다(PRD FR-0205)
    body.setGuide(stationSign(train, line.stations), epoch / 1000);
    moveTrain(state, now / 1000, dt);
    onRide?.(state.speed / MAX_SPEED, state.river !== null || railway.isRiver(state.track), dt);
    movePassengers(now / 1000, dt);
    moveCamera(cabin.figures[0], dt);
    moveOutside(state, train.nextStation, now / 1000, dt);
    renderer.render(scene, camera);

    frames++;
    if (now - measuredAt >= 1000) {
      const { triangles, calls } = renderer.info.render;
      onMeasure?.({ fps: (frames * 1000) / (now - measuredAt), triangles, calls });
      frames = 0;
      measuredAt = now;
    }
  }

  const repaintSigns = () => {
    body.repaintSigns();
    outside.repaintSigns();
  };
  repaintSigns();
  let disposed = false;
  void start();
  document.fonts.load(`800 40px ${SIGN_FONT}`, `이번 다음 역은 내릴 때는 ${line.stations.join("")}`).then(
    () => {
      if (!disposed) repaintSigns();
    },
    () => {},
  );

  /** 셰이더를 다 만든 뒤에 그리기 시작한다. 그리면서 만들면 그동안 화면 전체가 멈춘다 */
  async function start() {
    // 화질과 창밖을 고른 뒤라야 쓸 셰이더가 정해진다. 엔진을 만든 쪽이 먼저 고르게 한다
    await Promise.resolve();
    if (disposed) return;
    paint(phaseNow(clock.now()));
    await renderer.compileAsync(scene, camera);
    if (disposed) return;
    last = measuredAt = performance.now();
    draw(last);
    renderer.setAnimationLoop(draw);
    onReady?.();
  }

  return {
    setView(next) {
      if (next === view) return;
      view = next;
      if (next === "window") {
        const { x } = cabin.figures[0];
        windows = windowsNear(x);
        windowIndex = windows.reduce((best, at, i) => (Math.abs(at - x) < Math.abs(windows[best] - x) ? i : best), 0);
        windowX = windows[windowIndex];
        orbits.window = createOrbit("window");
      }
      if (next === "follow") {
        // 앉아 있으면 등 뒤가 벽이라 비스듬한 앞에서 본다
        const { facing, seated } = cabin.figures[0];
        orbits.follow = createOrbit("follow", seated > 0.5 ? facing + 0.9 - Math.PI : facing);
      }
      if (pose && !reducedMotion.matches) change = { from: pose, progress: 0 };
    },
    moveWindow,
    setQuality(quality) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, quality === "high" ? 2 : 1.25));
      light.castShadow(quality === "high");
      outside.setHighQuality(quality === "high");
      resize();
    },
    setOutside(next) {
      if (next.scenery !== outsideChoice.scenery) ride.setScenery(next.scenery);
      outsideChoice = next;
    },
    above(id) {
      const figure = view === "window" ? undefined : cabin.figures.find((one) => one.id === id);
      if (!figure) return null;
      const point = new THREE.Vector3(figure.x, HEAD_TOP, figure.z);
      const distance = point.distanceTo(camera.position);
      const { x, y, z } = point.project(camera);
      if (z > 1 || Math.abs(x) > 1 || Math.abs(y) > 1) return null;
      return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight, distance };
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      stopControls();
      outside.dispose();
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

/** 바닥에 그리는 고리. 내 자리와 걸어가는 곳을 알린다 */
function createMark(inner: number, outer: number, color: string) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
  return new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2), material);
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.DirectionalLight) object.dispose();
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
    object.geometry.dispose();
    for (const material of [object.material, object.userData.material].flat()) {
      material?.map?.dispose();
      material?.dispose();
    }
  });
}
