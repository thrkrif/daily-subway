import * as THREE from "three";
import { hash } from "../random";
import { SIGN_FONT } from "../sign";
import type { SkyFrame } from "./sky";
import { STAGE_Z, type Flash, type Stage } from "./stage";

const DRONES = 1500;
/** 다음 그림으로 옮겨 가는 시간과 그림을 보여 주는 시간(초) */
const MOVE_SECONDS = 4.2, HOLD_SECONDS = 6;
const WIDTH = 320, HEIGHT = 256;

type Draw = (g: CanvasRenderingContext2D) => void;

const words = (upper: string, lower: string, upperColor: string, lowerColor: string): Draw => (g) => {
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 92px ${SIGN_FONT}`;
  g.fillStyle = upperColor;
  g.fillText(upper, 160, 88, 310);
  g.fillStyle = lowerColor;
  g.fillText(lower, 160, 192, 310);
};

function fillHeart(g: CanvasRenderingContext2D, y: number, size: number) {
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    g.lineTo(160 + 16 * Math.sin(a) ** 3 * size, y - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * size);
  }
  g.fill();
}

function fillCircle(g: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fill();
}

/** 그려 둔 것의 일부를 지운다 */
function erase(g: CanvasRenderingContext2D, draw: () => void) {
  g.globalCompositeOperation = "destination-out";
  draw();
  g.globalCompositeOperation = "source-over";
}

const drawHeart: Draw = (g) => {
  g.fillStyle = "#ff4f86";
  fillHeart(g, 128, 7.4);
  erase(g, () => fillHeart(g, 128, 5.6));
  g.fillStyle = "#ffb3cc";
  fillHeart(g, 130, 3.2);
};

const drawTrain: Draw = (g) => {
  g.lineWidth = 9;
  g.strokeStyle = "#e8f1ff";
  g.beginPath();
  g.roundRect(22, 62, 276, 120, 26);
  g.stroke();
  g.fillStyle = "#5ee08d";
  g.fillRect(30, 148, 260, 13);
  g.strokeStyle = "#ffe29a";
  g.lineWidth = 7;
  for (const x of [50, 116, 182, 248]) g.strokeRect(x - 12, 86, 44, 38);
  g.strokeStyle = "#e8f1ff";
  for (const x of [76, 122, 206, 252]) {
    g.beginPath();
    g.arc(x, 198, 13, 0, Math.PI * 2);
    g.stroke();
  }
};

const drawMoon: Draw = (g) => {
  g.fillStyle = "#ffd24d";
  fillCircle(g, 150, 128, 98);
  erase(g, () => fillCircle(g, 196, 104, 86));
  g.fillStyle = "#9fd0ff";
  for (const [x, y, size] of [[214, 92, 26], [262, 160, 17], [196, 176, 12]]) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2, radius = i % 2 ? size * 0.45 : size;
      g.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    }
    g.fill();
  }
};

const FIGURES: Draw[] = [drawHeart, words("오늘의", "지하철", "#ffffff", "#3fe07c"), drawTrain, words("오늘도", "수고했어", "#ffcf4d", "#ff8fb8"), drawMoon];
const LETTERS = "오늘의지하철도수고했어";

type Dot = { x: number; y: number; color: THREE.Color };

/** 그림을 드론 수를 넘지 않는 가장 촘촘한 간격으로 찍는다 */
function toDots(draw: Draw): Dot[] {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return [];
  draw(g);
  const pixels = g.getImageData(0, 0, WIDTH, HEIGHT).data;
  for (let step = 3.2; ; step += 0.2) {
    const dots: Dot[] = [];
    for (let y = step / 2, row = 0; y < HEIGHT; y += step * 0.87, row++) {
      for (let x = ((row % 2) * step) / 2; x < WIDTH; x += step) {
        const at = (Math.floor(y) * WIDTH + Math.floor(x)) * 4;
        if (pixels[at + 3] <= 120) continue;
        const color = new THREE.Color().setRGB(pixels[at] / 255, pixels[at + 1] / 255, pixels[at + 2] / 255, THREE.SRGBColorSpace);
        dots.push({ x: (x - WIDTH / 2) / 128, y: (HEIGHT / 2 - y) / 128, color });
      }
    }
    if (dots.length <= DRONES) return dots;
  }
}

/** 드론쇼. 그림을 점으로 나눠 드론 한 대씩 맡긴다 */
export function createDrones() {
  const geometry = new THREE.BufferGeometry();
  const attribute = (name: string, size: number) => {
    const made = new THREE.BufferAttribute(new Float32Array(DRONES * size), size);
    geometry.setAttribute(name, made);
    return made;
  };
  const from = attribute("position", 3), to = attribute("destination", 3);
  const fromColor = attribute("fromColor", 4), toColor = attribute("toColor", 4), seed = attribute("seed", 1);
  for (let i = 0; i < DRONES; i++) seed.setX(i, hash(i, 140));

  const uniforms = { moved: { value: 0 }, time: { value: 0 }, pixelsPerUnit: { value: 1 }, size: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute vec3 destination; attribute vec4 fromColor, toColor; attribute float seed;
      uniform float moved, time, pixelsPerUnit, size; varying vec4 tint;
      void main() {
        // 드론마다 조금씩 늦게 떠난다
        float t = clamp(moved * 1.6 - seed * .6, 0., 1.);
        t = t * t * (3. - 2. * t);
        vec3 scatter = vec3(sin(seed * 40.), cos(seed * 61.), sin(seed * 83.)) * t * (1. - t) * .36;
        vec3 hover = vec3(sin(time * .9 + seed * 6.), cos(time * .8 + seed * 9.), 0.) * .004;
        tint = mix(fromColor, toColor, t);
        tint.a *= .86 + .14 * sin(time * 2. + seed * 30.);
        vec4 seen = modelViewMatrix * vec4(mix(position, destination, t) + scatter + hover, 1.);
        gl_Position = tint.a < .02 ? vec4(2., 2., 2., 1.) : projectionMatrix * seen;
        gl_PointSize = max(1.5, .6 * size * pixelsPerUnit / -seen.z);
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(tint.rgb, tint.a * (smoothstep(1., 0., r) * .55 + smoothstep(.5, .15, r)));
        #include <colorspace_fragment>
      }`,
  });

  /** 글꼴을 받아 점으로 바꾸기 전에는 null */
  let figures: Dot[][] | null = null;
  let requested = false;
  /** 보여 주는 그림의 차례. 시작 전에는 -1 */
  let step = -1;
  let moved = 0, held = 0;
  let place: { x: number; y: number; size: number } | null = null;
  const flash: Flash = { color: new THREE.Color("#bcd4ff").multiplyScalar(0.3), x: 0 };

  function loadFigures() {
    if (requested) return;
    requested = true;
    const make = () => (figures = FIGURES.map(toDots));
    document.fonts.load(`800 92px ${SIGN_FONT}`, LETTERS).then(make, make);
  }

  /** 지금 모양에서 떠나 다음 그림으로 간다 */
  function nextFigure(dots: Dot[]) {
    from.array.set(to.array);
    fromColor.array.set(toColor.array);
    const order = dots.map((_, i) => i).sort((a, b) => hash(a, 150 + step) - hash(b, 150 + step));
    for (let i = 0; i < DRONES; i++) {
      // 그림에 쓰지 않는 드론은 불을 끄고 겹쳐 난다
      const { x, y, color } = dots[order[i % dots.length]];
      to.setXYZ(i, x, y, 0);
      toColor.setXYZW(i, color.r, color.g, color.b, i < dots.length ? 1 : 0);
    }
    for (const changed of [from, to, fromColor, toColor]) changed.needsUpdate = true;
    moved = 0;
    held = 0;
  }

  return {
    geometry,
    material,
    /** 물 위에 모인 모습에서 시작한다 */
    reset() {
      step = -1;
      place = null;
      for (let i = 0; i < DRONES; i++) {
        to.setXYZ(i, (hash(i, 141) - 0.5) * 2.4, -2.6 - hash(i, 142) * 0.4, 0);
        toColor.setXYZW(i, 0.6, 0.8, 1, 0.5);
      }
      loadFigures();
    },
    /** 아직 그림을 준비하지 못했으면 null */
    update({ camera, time, dt, still, pixelsPerUnit }: SkyFrame, stage: Stage, objects: THREE.Object3D[]): Flash | null {
      if (!figures?.[0].length) return null;
      moved = still ? 1 : Math.min(1, moved + dt / MOVE_SECONDS);
      if (moved === 1 && !still) held += dt;
      if (step < 0 || held > HOLD_SECONDS) {
        step++;
        nextFigure(figures[step % figures.length]);
        if (still) moved = 1;
      }
      place ??= { x: stage.x, y: stage.figureY, size: stage.figure };
      const { damp } = THREE.MathUtils;
      place = { x: damp(place.x, stage.x, 1.5, dt), y: damp(place.y, stage.figureY, 3, dt), size: damp(place.size, stage.figure, 3, dt) };
      uniforms.moved.value = moved;
      uniforms.time.value = time % 3600;
      uniforms.pixelsPerUnit.value = pixelsPerUnit;
      uniforms.size.value = place.size / 14;
      for (const object of objects) {
        object.position.set(place.x, place.y, STAGE_Z);
        object.scale.setScalar(place.size);
        object.rotation.y = Math.atan2(camera.position.x - place.x, camera.position.z - STAGE_Z);
      }
      flash.x = place.x;
      return flash;
    },
  };
}
