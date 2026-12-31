import * as THREE from "three";
import { HALF_WIDTH } from "../layout";
import { hash } from "../random";
import type { RideState } from "./ride";
import type { SkyFrame } from "./sky";
import type { Falling } from "./weather";

const DROPS = 5600;
/** 화질 "가볍게"에서 내리는 양 */
const LIGHT_DROPS = 2000;
/** 객차 벽의 바깥. 이보다 안쪽에는 내리지 않는다 */
const OUTSIDE = HALF_WIDTH + 0.7;
/** 되풀이되는 범위의 길이와 높이 */
const LENGTH = 70, HEIGHT = 36;
/** 가까운 쪽에 내리는 비율 */
const NEAR_SHARE = 0.22;

/** 눈송이와 빗방울. 객차 바깥에만 내리고, 열차가 빨라지면 비스듬해진다. 움직임은 GPU 가 계산한다 */
export function createFalling() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: DROPS * 3 }, (_, i) => hash(i, 160)), 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: DROPS }, (_, i) => hash(i, 161)), 1));
  const uniforms = {
    rain: { value: false }, fallen: { value: 0 }, shift: { value: 0 }, time: { value: 0 }, speed: { value: 0 },
    pixelsPerUnit: { value: 1 }, pixelRatio: { value: 1 }, aspect: { value: 1 }, showNear: { value: true }, eyeX: { value: 0 },
    color: { value: new THREE.Color() }, opacity: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      attribute float seed;
      uniform bool rain, showNear; uniform float fallen, shift, time, speed, pixelsPerUnit, pixelRatio, aspect, eyeX;
      varying float strength, size; varying vec2 way;
      void main() {
        bool near = position.z < ${NEAR_SHARE};
        vec3 p;
        float drift = rain ? 0. : sin(time * (.5 + seed) + seed * 40.) * .5;
        p.x = mod(position.x * ${LENGTH}. - shift - eyeX + drift + ${LENGTH / 2}., ${LENGTH}.) - ${LENGTH / 2}. + eyeX;
        p.y = mod(position.y * ${HEIGHT}. - fallen * (.75 + .5 * seed), ${HEIGHT}.) - 13.;
        p.z = near ? ${OUTSIDE} + position.z * 22. : -${OUTSIDE} - pow((position.z - ${NEAR_SHARE}) / ${1 - NEAR_SHARE}, 1.9) * 46.;
        vec4 seen = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * seen;
        float away = -seen.z;
        // 화면에서 떨어지는 방향. 빗줄기를 그쪽으로 눕힌다
        vec4 next = projectionMatrix * modelViewMatrix * vec4(p + vec3(-speed, -9., 0.) * .02, 1.);
        way = normalize((next.xy / next.w - gl_Position.xy / gl_Position.w) * vec2(aspect, 1.) + vec2(0., -1e-5));
        size = rain ? clamp(.75 * pixelsPerUnit / away, 9. * pixelRatio, 150. * pixelRatio) : clamp((.1 + .15 * seed * seed) * pixelsPerUnit / away, 2.6 * pixelRatio, 34. * pixelRatio);
        gl_PointSize = size;
        strength = smoothstep(.6, 2.2, away) * (1. - .55 * smoothstep(16., 50., away));
        if (near && !showNear) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `
      uniform bool rain; uniform float pixelRatio, opacity; uniform vec3 color; varying float strength, size; varying vec2 way;
      void main() {
        vec2 at = (gl_PointCoord - .5) * vec2(1., -1.);
        float shape;
        if (rain) {
          float across = abs(dot(at, vec2(-way.y, way.x))) * size, width = max(pixelRatio * .75, size * .011);
          shape = smoothstep(width * 1.6, width * .4, across) * smoothstep(.5, .08, abs(dot(at, way)));
        } else shape = smoothstep(.5, .05, length(at));
        gl_FragColor = vec4(color, shape * strength * opacity);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.visible = false;
  let speed = 0;

  return {
    points,
    set(falling: Falling | null) {
      points.visible = falling !== null;
      if (!falling) return;
      speed = falling.speed;
      uniforms.rain.value = falling.kind === "rain";
      uniforms.color.value.set(falling.color);
      uniforms.opacity.value = falling.opacity;
    },
    setLight(light: boolean) {
      geometry.setDrawRange(0, light ? LIGHT_DROPS : DROPS);
    },
    update(ride: RideState, { camera, view, time, dt, still, pixelRatio, pixelsPerUnit }: SkyFrame) {
      if (!points.visible) return;
      // 떨어진 거리를 한 바퀴로 끊어도 이어져 보이게, 모든 빠르기로 나누어떨어지는 큰 수를 쓴다
      if (!still) uniforms.fallen.value = (uniforms.fallen.value + speed * dt) % (HEIGHT * 2000);
      uniforms.shift.value = ride.track % LENGTH;
      uniforms.time.value = time % 3600;
      uniforms.speed.value = still ? 0 : ride.speed;
      uniforms.pixelRatio.value = pixelRatio;
      uniforms.pixelsPerUnit.value = pixelsPerUnit;
      uniforms.aspect.value = camera.aspect;
      // 비스듬한 시점에서는 카메라와 객차 사이를 가리지 않는다
      uniforms.showNear.value = view !== "cutaway";
      uniforms.eyeX.value = camera.position.x;
    },
  };
}
