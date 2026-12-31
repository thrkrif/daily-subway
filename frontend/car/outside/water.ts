import * as THREE from "three";
import { hash } from "../random";
import { WATER } from "./shapes";
import { STAGE_Z, type Flash } from "./stage";
import type { Palette } from "./weather";

const SIZE = 256;
/** 물결 무늬가 이 거리마다 되풀이된다. 셰이더의 세 무늬 크기로 모두 나누어떨어져야 한다 */
const REPEAT = 640;

/** 잔물결의 기울기(빨강, 초록)와 높이(파랑)를 담은 무늬 */
function createWaves(): THREE.DataTexture {
  const height = new Float32Array(SIZE * SIZE);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const { lerp, clamp } = THREE.MathUtils;
  for (const [cells, strength] of [[6, 1], [13, 0.55], [29, 0.3], [57, 0.14]]) {
    const grid = Float32Array.from({ length: cells * cells }, (_, i) => hash(i, cells));
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
    for (let i = 0; i < height.length; i++) {
      const u = ((i % SIZE) / SIZE) * cells, v = (Math.floor(i / SIZE) / SIZE) * cells;
      const x = Math.floor(u), y = Math.floor(v), tx = smooth(u - x), ty = smooth(v - y);
      height[i] += strength * lerp(lerp(at(x, y), at(x + 1, y), tx), lerp(at(x, y + 1), at(x + 1, y + 1), tx), ty);
    }
  }
  const data = new Uint8Array(SIZE * SIZE * 4);
  const heightAt = (x: number, y: number) => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  const slope = (before: number, after: number) => clamp(128 + (after - before) * 700, 0, 255);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const pixel = [slope(heightAt(x - 1, y), heightAt(x + 1, y)), slope(heightAt(x, y - 1), heightAt(x, y + 1)), clamp(heightAt(x, y) * 128, 0, 255), 255];
      data.set(pixel, (y * SIZE + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** 강물. 비친 모습이 보이도록 조금 비치고, 해나 달 쪽으로 반짝이는 길이 난다 */
export function createWater(toSun: THREE.Vector3) {
  const waves = createWaves();
  const color = () => ({ value: new THREE.Color() });
  const uniforms = {
    waves: { value: waves }, deep: color(), low: color(), top: color(), sun: color(), toSun: { value: toSun },
    time: { value: 0 }, shift: { value: 0 }, glint: { value: 1 }, near: { value: 0 }, far: { value: 0 },
    ripples: { value: 1 }, rain: { value: false }, flash: color(), toFlash: { value: new THREE.Vector2(0, -1) },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: "varying vec3 at; void main() { vec4 p = modelMatrix * vec4(position, 1.); at = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `
      uniform sampler2D waves; uniform vec3 deep, low, top, sun, toSun; uniform float time, shift, glint, near, far, ripples;
      uniform bool rain; uniform vec3 flash; uniform vec2 toFlash; varying vec3 at;
      // 빗방울이 떨어진 자리에서 퍼지는 동그라미
      float ring(vec2 p) {
        vec2 cell = floor(p), f = fract(p) - .5;
        float seed = fract(sin(dot(cell, vec2(12.71, 31.17))) * 437.58), age = fract(time * .55 + seed * 7.);
        f += (vec2(seed, fract(seed * 17.)) - .5) * .4;
        return smoothstep(.05, 0., abs(length(f) - age * .3)) * (1. - age) * step(.35, seed);
      }
      void main() {
        vec2 p = at.xz + vec2(shift, 0.);
        float away = distance(cameraPosition, at);
        // 크기가 다른 물결 셋을 서로 다른 쪽으로 흘린다
        vec3 a = texture2D(waves, p / vec2(80., 40.) + vec2(time * .006, time * .011)).xyz;
        vec3 b = texture2D(waves, p / vec2(32., 16.) + vec2(-time * .017, time * .012)).xyz;
        vec3 c = texture2D(waves, p / vec2(10., 5.) + vec2(time * .03, -time * .041)).xyz;
        vec2 slope = ((a.xy - .5) * .55 + (b.xy - .5) * .75 + (c.xy - .5) * .6 * smoothstep(150., 25., away)) * ripples;
        vec3 normal = normalize(vec3(-slope.x * .55, 1., -slope.y * .85));
        vec3 toEye = normalize(cameraPosition - at);
        vec3 bounced = reflect(-toEye, normal);
        // 비스듬히 볼수록 하늘이 많이 비친다
        float mirror = .05 + .95 * pow(1. - clamp(dot(normal, toEye), 0., 1.), 4.);
        vec3 sky = mix(low, top, clamp(bounced.y * 2.2, 0., 1.));
        vec3 color = mix(deep, sky, clamp(mirror * 1.05, 0., .9));
        color = mix(color, sky, smoothstep(.55, .78, (a.z + b.z) * .5) * .22);
        color *= .9 + .2 * smoothstep(.3, .75, b.z);
        // 해나 달 아래로 난 빛길과 그 위의 반짝임
        vec2 ahead = -toEye.xz / max(length(toEye.xz), 1e-4);
        float lane = pow(max(dot(normalize(toSun.xz), ahead), 0.), 260.);
        vec3 disc = normalize(vec3(toSun.x, max(toSun.y, .05), toSun.z));
        float shine = pow(max(dot(normalize(vec3(bounced.x, abs(bounced.y), bounced.z)), disc), 0.), 90.);
        float spark = smoothstep(.56, .7, b.z * .55 + c.z * .45 + .06 * sin(time * 2. + c.x * 30.));
        color += sun * glint * (shine * .55 + lane * (.16 + spark * 1.1) * smoothstep(12., 60., away));
        if (rain) color += low * .8 * (ring(p * .42) + ring(p * .27 + 3.7)) * smoothstep(95., 18., away);
        color += flash * pow(max(dot(toFlash, ahead), 0.), 70.) * (.14 + spark * .7) * smoothstep(10., 60., away);
        color = mix(color, low, smoothstep(near, far, away));
        gl_FragColor = vec4(color, mix(.93, .6, clamp(mirror * 1.7, 0., 1.)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1000, 400).rotateX(-Math.PI / 2), material);
  mesh.position.y = WATER;
  return {
    mesh,
    setPalette(palette: Palette) {
      uniforms.deep.value.set(palette.water.deep);
      uniforms.low.value.set(palette.sky.low);
      uniforms.top.value.set(palette.sky.top);
      uniforms.sun.value.set(palette.disc.color);
      uniforms.glint.value = palette.water.glint;
      uniforms.near.value = palette.fog.near;
      uniforms.far.value = palette.fog.far;
      uniforms.ripples.value = palette.ripples.strength;
      uniforms.rain.value = palette.ripples.rain;
    },
    flow(time: number, track: number) {
      uniforms.time.value = time % 3600;
      uniforms.shift.value = track % REPEAT;
    },
    /** 한강 행사의 빛이 물 위에 길게 비친다 */
    setFlash(flash: Flash | null, eye: THREE.Vector3) {
      if (!flash) return void uniforms.flash.value.setRGB(0, 0, 0);
      uniforms.flash.value.copy(flash.color);
      uniforms.toFlash.value.set(flash.x - eye.x, STAGE_Z - eye.z).normalize();
    },
    dispose: () => waves.dispose(),
  };
}

/** 강물에 비친 모습. 풍경을 뒤집어 물 밑에 놓고 비치는 물로 덮는다 */
export function createReflection() {
  const group = new THREE.Group();
  group.scale.y = -1;
  group.position.y = WATER * 2;
  const pairs: { from: THREE.Mesh; to: THREE.Mesh }[] = [];
  return {
    group,
    add(...meshes: THREE.Mesh[]) {
      for (const from of meshes) {
        const { geometry, material } = from;
        const to = from instanceof THREE.InstancedMesh ? new THREE.InstancedMesh(geometry, material, 0) : new THREE.Mesh(geometry, material);
        if (from instanceof THREE.InstancedMesh && to instanceof THREE.InstancedMesh) to.instanceMatrix = from.instanceMatrix;
        to.frustumCulled = false;
        group.add(to);
        pairs.push({ from, to });
      }
    },
    /** 풍경이 움직인 뒤에 부른다 */
    follow() {
      for (const { from, to } of pairs) {
        to.position.copy(from.position);
        to.visible = from.visible;
        if (!(from instanceof THREE.InstancedMesh && to instanceof THREE.InstancedMesh)) continue;
        to.count = from.count;
        to.instanceColor = from.instanceColor;
      }
    },
  };
}
