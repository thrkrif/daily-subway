import * as THREE from "three";
import { CEILING, HALF_WIDTH, HEADER, LAMP_Z } from "./layout";

const glsl = (value: number) => value.toFixed(4);

/** 천장 등, 구석의 어둠, 비친 모습. 객차를 긴 상자로 보고 계산해 그림자나 반사를 따로 그리지 않는다 */
const ROOM = `
  uniform vec3 windowLight;
  varying vec3 vRoom;
  varying float vGloss;

  // 길게 늘어선 등 두 줄이 그 면을 비추는 정도
  float lampShare(vec3 p, vec3 n) {
    float sum = 0.;
    for (float side = -1.; side < 2.; side += 2.) {
      vec2 way = vec2(${glsl(CEILING)} - p.y, side * ${glsl(LAMP_Z)} - p.z);
      float away = max(length(way), .35);
      sum += max(dot(n.yz, way / away) * .85 + .15, 0.) / away;
    }
    return sum;
  }

  // 바닥, 천장, 벽이 만나는 구석일수록 어둡다
  float corner(vec3 p, vec3 n) {
    float upright = 1. - abs(n.y);
    float side = max(${glsl(HALF_WIDTH)} - abs(p.z), 0.);
    float low = 1. - .42 * upright * exp(-max(p.y, 0.) * 6.);
    float edge = 1. - .34 * abs(n.y) * exp(-side * 3.2);
    // 앞으로 나온 천장 옆면의 바로 아래
    float below = ${glsl(HEADER.bottom)} - p.y;
    float ledge = 1. - .4 * upright * exp(-max(below, 0.) * 7.) * step(0., below) * (1. - smoothstep(.02, .16, side));
    return low * edge * ledge;
  }

  // 그 자리에서 그 방향을 보면 보이는 객차 안. spread 는 한 픽셀이 덮는 방향의 폭이다.
  // 봉처럼 가는 곡면에 비친 등이 점선으로 끊기지 않게 그만큼 번지고 옅어진다
  vec3 seen(vec3 p, vec3 d, float blur, float spread) {
    float toFlat = ((d.y > 0. ? ${glsl(CEILING)} : 0.) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
    float toWall = ((d.z > 0. ? ${glsl(HALF_WIDTH)} : -${glsl(HALF_WIDTH)}) - p.z) / (abs(d.z) < 1e-4 ? 1e-4 : d.z);
    if (toFlat < toWall) {
      if (d.y < 0.) return vec3(.5, .48, .45);
      float smear = spread * toFlat * 1.5;
      float lamp = 1. - smoothstep(.1, .14 + blur + smear, abs(abs(p.z + d.z * toFlat) - ${glsl(LAMP_Z)}));
      return vec3(mix(.62, 1.9, lamp * .2 / (.2 + smear)));
    }
    float y = p.y + d.y * toWall;
    float pane = smoothstep(.94 - blur, .94 + blur, y) * (1. - smoothstep(1.8 - blur, 1.8 + blur, y));
    return mix(vec3(.62), windowLight, pane);
  }
`;

const SHADE = `
  vec3 roomNormal = inverseTransformDirection(normal, viewMatrix);
  float dim = corner(vRoom, roomNormal);
  reflectedLight.indirectDiffuse *= dim * (mix(vec3(.58, .56, .55), vec3(.7), roomNormal.y * .5 + .5) + .54 * lampShare(vRoom, roomNormal));
`;

const REFLECT = `
  if (vGloss > .01) {
    vec3 away = normalize(vRoom - cameraPosition);
    float metal = step(.7, vGloss);
    float grazing = pow(1. - saturate(-dot(away, roomNormal)), 3.);
    vec3 ray = reflect(away, roomNormal);
    vec3 turn = fwidth(ray);
    vec3 mirror = seen(vRoom, ray, mix(.3, .12, vGloss), max(turn.x, max(turn.y, turn.z))) * mix(vec3(1.), diffuseColor.rgb * 1.25, metal);
    outgoingLight = mix(outgoingLight, mirror * irradiance * RECIPROCAL_PI * dim, vGloss * mix(.1 + .9 * grazing, .8, metal));
  }
`;

/** 잔무늬. 멀어서 뭉개질 크기가 되면 흐려진다 */
const SPECKLE = `
  vec2 grain = vRoom.xz * 85.;
  float fleck = fract(sin(dot(floor(grain), vec2(127.1, 311.7))) * 43758.5453);
  float near = 1. - smoothstep(.25, .9, max(fwidth(grain.x), fwidth(grain.y)));
  diffuseColor.rgb *= 1. + near * (step(.9, fleck) * .05 - step(fleck, .12) * .07);
`;

/** 객차 안에 있는 것을 칠한다. 밝기는 고르게 비추는 빛(`light.ts`)을 따른다. 유리창에 비칠 창밖의 색은 함께 쓴다 */
export function createInsideMaterials() {
  const windowLight = { value: new THREE.Color("#ffffff") };

  function make(options: THREE.MeshLambertMaterialParameters, floor = false) {
    const material = new THREE.MeshLambertMaterial(options);
    material.customProgramCacheKey = () => (floor ? "inside-floor" : "inside");
    material.onBeforeCompile = (shader) => {
      shader.uniforms.windowLight = windowLight;
      shader.vertexShader = `attribute float gloss; varying vec3 vRoom; varying float vGloss;\n${shader.vertexShader}`.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 room = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          room = instanceMatrix * room;
        #endif
        vRoom = (modelMatrix * room).xyz;
        vGloss = gloss;`,
      );
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${ROOM}\nvoid main() {`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${floor ? SPECKLE : ""}`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${SHADE}`)
        .replace("#include <opaque_fragment>", `${REFLECT}\n#include <opaque_fragment>`);
    };
    return material;
  }

  return {
    /** 색을 꼭짓점에 넣은 도형 */
    painted: make({ vertexColors: true }),
    floor: make({ vertexColors: true }, true),
    /** 색을 승객마다 따로 주는 몸 */
    plain: make({}),
    /** 의자 끝의 비치는 칸막이 */
    clear: make({ vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }),
    setWindowLight(color: string, strength: number) {
      windowLight.value.set(color).multiplyScalar(strength);
    },
  };
}

export type InsideMaterials = ReturnType<typeof createInsideMaterials>;
