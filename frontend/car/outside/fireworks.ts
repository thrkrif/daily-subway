import * as THREE from "three";
import { hash } from "../random";
import type { SkyFrame } from "./sky";
import { STAGE_Z, type Flash, type Stage } from "./stage";
import { WATER } from "./shapes";

/** 한꺼번에 보이는 불꽃의 수, 불꽃마다의 불똥, 불똥마다의 꼬리 */
const BURSTS = 10, SPARKS = 230, TAIL = 6;
/** 물 위에서 터지는 곳까지 올라가는 시간(초) */
const RISE = 1.3;
/** "동작 줄이기"에서 멈춰 보여 줄, 활짝 핀 때 */
const STILL_AGE = 0.65;

const ROUND = 0, WILLOW = 1, RING = 2, HEART = 3;
const COLORS = [["#ff2f78", "#ff5fa8"], ["#ffc21f", "#ff7a1f"], ["#2fa4ff", "#5a7cff"], ["#5cf04a", "#b8ff4a"], ["#a94dff", "#e05cff"], ["#ffe2a0", "#ffb02b"], ["#ff4230", "#ff7a3a"], ["#1fe8c4", "#35c8ff"]];

function createSparks(): THREE.BufferGeometry {
  const ways: number[] = [], sparks: number[] = [];
  for (let burst = 0; burst < BURSTS; burst++) {
    for (let i = 0; i < SPARKS; i++) {
      // 공 모양으로 고르게 퍼지는 방향
      const y = 1 - (2 * (i + 0.5)) / SPARKS, radius = Math.sqrt(1 - y * y), turn = i * 2.39996;
      for (let tail = 0; tail < TAIL; tail++) {
        ways.push(Math.cos(turn) * radius, y, Math.sin(turn) * radius);
        sparks.push(burst, i, tail, hash(i, 130 + burst));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(ways, 3));
  geometry.setAttribute("spark", new THREE.Float32BufferAttribute(sparks, 4));
  return geometry;
}

/** 불꽃놀이. 불똥 하나하나의 자리는 GPU 가 계산한다 */
export function createFireworks(random: () => number = Math.random) {
  const list = <T>(make: () => T) => Array.from({ length: BURSTS }, make);
  const uniforms = {
    now: { value: 0 }, pixelsPerUnit: { value: 1 },
    // 터지는 자리와 때
    at: { value: list(() => new THREE.Vector4(0, 0, 0, -99)) },
    // 모양, 반지름, 이어지는 시간
    kind: { value: list(() => new THREE.Vector3()) },
    first: { value: list(() => new THREE.Color()) },
    last: { value: list(() => new THREE.Color()) },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute vec4 spark;
      uniform float now, pixelsPerUnit; uniform vec4 at[${BURSTS}]; uniform vec3 kind[${BURSTS}], first[${BURSTS}], last[${BURSTS}];
      varying vec3 tint; varying float strength;
      void main() {
        int burst = int(spark.x + .5);
        vec4 center = at[burst]; vec3 k = kind[burst];
        float tail = spark.z, age = now - center.w - tail * .062, size = 1.25 - .15 * tail;
        vec3 p = center.xyz;
        strength = 0.; tint = vec3(1.);
        if (age > -${RISE} && age < 0. && spark.y < 1.5) {
          // 물 위에서 올라가는 불씨
          p.y = mix(${WATER.toFixed(1)}, center.y, 1. - pow(-age / ${RISE}, 2.));
          p.x += sin(age * 9. + spark.x) * .12;
          tint = vec3(1., .82, .5);
          strength = .75 * (1. - tail / 6.) * smoothstep(0., .25, .1 - age);
          size = .7;
        } else if (age >= 0. && age < k.z) {
          float life = age / k.z, turn = spark.y / ${SPARKS}. * 6.28318;
          vec3 way = position;
          if (k.x > 2.5) way = vec3(16. * pow(abs(sin(turn)), 3.) * sign(sin(turn)), 13. * cos(turn) - 5. * cos(2. * turn) - 2. * cos(3. * turn) - cos(4. * turn) + 2., 0.) / 15.;
          else if (k.x > 1.5) way = mod(spark.y, 2.) < .5 ? vec3(cos(turn), sin(turn) * .45, sin(turn) * .8) : way * .5;
          else way *= .82 + .3 * spark.w;
          p += way * k.y * (1. - exp(-age * 2.7));
          p.y -= (k.x > .5 && k.x < 1.5 ? 1.15 : .55) * age * age;
          tint = mix(vec3(1.), mix(first[burst], last[burst], smoothstep(.15, .6, life)), smoothstep(0., .07, life));
          float twinkle = .35 + .65 * step(.45, fract(sin(spark.w * 91. + floor(now * 11.)) * 437.));
          strength = pow(1. - life, 1.05) * (1. - tail / 6.5) * mix(1., twinkle, smoothstep(.55, .85, life));
          // 불꽃마다 하나는 가운데의 큰 빛이다. 음수로 구분한다
          if (spark.y < .5 && tail < .5) { p = center.xyz; size = k.y * 3.4; strength = -.42 * exp(-age * 1.7); tint = first[burst]; }
        }
        vec4 seen = modelViewMatrix * vec4(p, 1.);
        gl_Position = strength == 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * seen;
        gl_PointSize = max(1.5, size * pixelsPerUnit / -seen.z);
      }`,
    fragmentShader: `
      varying vec3 tint; varying float strength;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        float glow = strength < 0. ? -strength * pow(max(0., 1. - r), 2.) : strength * (smoothstep(1., 0., r) * .7 + smoothstep(.45, .1, r));
        gl_FragColor = vec4(tint, glow);
        #include <colorspace_fragment>
      }`,
  });
  let slot = 0;
  /** 다음에 쏘아 올릴 때. 시작 전이면 null */
  let next: number | null = null;
  const flash: Flash = { color: new THREE.Color(), x: 0 };

  function launch(at: number, stage: Stage, kind: number) {
    slot = (slot + 1) % BURSTS;
    const away = () => random() * 2 - 1;
    uniforms.at.value[slot].set(stage.x + away() * stage.wide, stage.y + away() * stage.high, STAGE_Z + random() * 10, at);
    uniforms.kind.value[slot].set(kind, stage.burst * (0.8 + random() * 0.35) * (kind === HEART ? 0.75 : 1), kind === WILLOW ? 3.5 : 2.6);
    const [first, last] = kind === WILLOW ? ["#ffc04a", "#ff8420"] : kind === HEART ? ["#ff2f6e", "#ff7aa8"] : COLORS[Math.floor(random() * COLORS.length)];
    uniforms.first.value[slot].set(first);
    uniforms.last.value[slot].set(last);
  }

  function pickKind() {
    const pick = random();
    return pick < 0.5 ? ROUND : pick < 0.72 ? WILLOW : pick < 0.89 ? RING : HEART;
  }

  /** 가장 밝은 불꽃의 빛 */
  function measureFlash(now: number) {
    let brightest = 0;
    flash.color.setRGB(0, 0, 0);
    uniforms.at.value.forEach(({ x, w }, i) => {
      const age = now - w;
      const strength = age > 0 ? Math.min(1, age * 8) * Math.exp(-age * 1.7) : 0;
      if (strength <= brightest) return;
      brightest = strength;
      flash.x = x;
      flash.color.copy(uniforms.first.value[i]).multiplyScalar(strength);
    });
    return flash;
  }

  return {
    geometry: createSparks(),
    material,
    reset() {
      next = null;
      uniforms.at.value.forEach((at) => (at.w = -99));
    },
    update({ time, still, pixelsPerUnit }: SkyFrame, stage: Stage): Flash {
      uniforms.pixelsPerUnit.value = pixelsPerUnit;
      if (still) {
        if (next === null) for (const kind of [ROUND, RING, HEART, ROUND]) launch(0, stage, kind);
        next = Infinity;
        uniforms.now.value = STILL_AGE;
        return measureFlash(STILL_AGE);
      }
      uniforms.now.value = time;
      // 다른 탭에 다녀오는 등 오래 쉬었거나 멈춰 두었으면 지금부터 다시 쏜다
      if (next === null || Math.abs(next - time) > 9) next = time;
      if (time >= next) {
        const pick = random();
        const many = pick < 0.22 ? 4 : pick < 0.5 ? 2 : 1;
        for (let i = 0; i < many; i++) launch(time + RISE + i * 0.22, stage, pickKind());
        next = time + 0.75 + many * 0.42 + random() * 0.5;
      }
      return measureFlash(time);
    },
  };
}
