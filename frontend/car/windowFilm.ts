import * as THREE from "three";
import type { Falling } from "./outside/weather";

/** 창에 맺힌 빗방울, 또는 가장자리에 낀 성에 */
export function createWindowFilm() {
  const uniforms = { rain: { value: false }, run: { value: 0 }, lean: { value: 0 }, brightness: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    visible: false,
    uniforms,
    vertexShader: "varying vec2 at, pane; varying float away; void main() { at = position.xy; pane = uv; vec4 seen = modelViewMatrix * vec4(position, 1.); away = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `
      uniform bool rain; uniform float run, lean, brightness; varying vec2 at, pane; varying float away;
      float random(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(random(i), random(i + vec2(1., 0.)), f.x), mix(random(i + vec2(0., 1.)), random(i + vec2(1., 1.)), f.x), f.y);
      }
      // x 는 진하기, y 는 밝기. running 이면 흘러내린다
      vec2 drop(vec2 p, float cell, bool running) {
        if (running) p.x += p.y * lean;
        vec2 g = p / cell;
        if (running) g.y += run * (.35 + random(vec2(floor(g.x), 3.)));
        vec2 id = floor(g), f = fract(g) - .5;
        if (random(id) < (running ? .86 : .8)) return vec2(0.);
        f -= (vec2(random(id + 7.), random(id + 13.)) - .5) * .45;
        f.y *= running ? .62 : .9;
        float radius = .07 + .13 * random(id + 3.);
        return vec2(smoothstep(1., .72, length(f) / radius), smoothstep(.8, -.9, f.y / radius));
      }
      void main() {
        float amount, light;
        if (rain) {
          vec2 big = drop(at, .05, false), small = drop(at + 3.7, .028, false), running = drop(at + 9.1, .075, true);
          amount = max(max(big.x, small.x * .7), running.x) * .4 * brightness * brightness * smoothstep(8., 2.6, away);
          light = running.x > .1 ? running.y : max(big.y, small.y);
        } else {
          float rough = noise(at * 9.) * .5 + noise(at * 26.) * .3 + noise(at * 70.) * .2;
          float side = min(pane.x, 1. - pane.x) * 3.4;
          float corner = min(length(vec2(side * .75, pane.y)) * .62, pane.y * 1.5);
          float edge = min(corner, min(length(vec2(side, 1. - pane.y)) * .95, side * 1.25));
          amount = smoothstep(.2, 0., edge - rough * .17) * .85;
          light = .8 + rough * .2;
        }
        vec3 dark = rain ? vec3(.62, .76, .86) : vec3(.2, .26, .33);
        gl_FragColor = vec4(mix(dark, vec3(.97, .985, 1.), light) * brightness, amount);
        #include <colorspace_fragment>
      }`,
  });
  let speed = 0;

  return {
    material,
    set(falling: Falling | null) {
      material.visible = falling !== null;
      if (!falling) return;
      uniforms.rain.value = falling.kind === "rain";
      uniforms.brightness.value = falling.film;
    },
    /** 빠르게 달릴수록 빗방울이 빨리, 비스듬히 흘러내린다 */
    update(trainSpeed: number, dt: number) {
      speed += (trainSpeed - speed) * (1 - Math.exp(-4 * dt));
      uniforms.run.value += dt * (0.5 + speed * 0.16);
      uniforms.lean.value = -speed * 0.09;
    },
  };
}
