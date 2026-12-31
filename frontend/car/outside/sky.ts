import * as THREE from "three";
import { merge } from "../parts";
import { hash } from "../random";
import type { ViewMode } from "../view";
import type { Palette } from "./weather";

const RADIANS = Math.PI / 180;
/** 해와 달이 뜨는 방향. 객차의 먼 쪽 창에서 조금 왼쪽이다 */
const DISC_AZIMUTH = -16 * RADIANS;

const POSITION_ONLY = "gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);";

function createDome() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color() },
      low: { value: new THREE.Color() },
      glow: { value: new THREE.Color() },
      sun: { value: new THREE.Vector3() },
      power: { value: 0 },
    },
    vertexShader: `varying vec3 way; void main() { way = position; ${POSITION_ONLY} }`,
    fragmentShader: `
      uniform vec3 top, low, glow, sun; uniform float power; varying vec3 way;
      void main() {
        vec3 d = normalize(way);
        float toSun = max(dot(d, sun), 0.);
        vec3 color = mix(low, top, pow(clamp(d.y * 3., 0., 1.), .7));
        color += glow * power * (pow(toSun, 60.) * .32 + pow(toSun, 9.) * .16);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 20), material);
  mesh.renderOrder = -5;
  return { mesh, uniforms: material.uniforms };
}

/** 달의 얼룩 */
function createMoonFace(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "rgba(150,152,184,.5)";
    for (const [x, y, radius] of [[44, 46, 17], [72, 38, 12], [80, 66, 19], [50, 82, 13], [66, 96, 8], [96, 44, 7], [32, 68, 7]]) {
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createHalo() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color() }, strength: { value: 0 } },
    vertexShader: `varying vec2 at; void main() { at = uv * 2. - 1.; ${POSITION_ONLY} }`,
    fragmentShader: "uniform vec3 color; uniform float strength; varying vec2 at; void main() { gl_FragColor = vec4(color, strength * pow(max(0., 1. - length(at)), 2.2)); }",
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.renderOrder = -3;
  return { mesh, uniforms: material.uniforms };
}

function createStars() {
  const positions: number[] = [], seeds: number[] = [];
  for (let i = 0; i < 620; i++) {
    const azimuth = (hash(i, 81) - 0.5) * 5.6, elevation = 0.03 + hash(i, 82) ** 1.5 * 1.1;
    positions.push(Math.sin(azimuth) * Math.cos(elevation) * 600, Math.sin(elevation) * 600, -Math.cos(azimuth) * Math.cos(elevation) * 600);
    seeds.push(hash(i, 83));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new THREE.Float32BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, pixelRatio: { value: 1 } },
    vertexShader: `
      attribute float seed; uniform float time, pixelRatio; varying float brightness;
      void main() {
        brightness = (.45 + .55 * seed) * (.75 + .25 * sin(time * (.6 + seed * 2.) + seed * 50.));
        gl_PointSize = pixelRatio * (1.1 + seed * seed * 2.4);
        ${POSITION_ONLY}
      }`,
    fragmentShader: "varying float brightness; void main() { gl_FragColor = vec4(1., .97, .9, brightness * smoothstep(.5, .15, length(gl_PointCoord - .5))); }",
  });
  const points = new THREE.Points(geometry, material);
  points.renderOrder = -4;
  points.frustumCulled = false;
  return { points, uniforms: material.uniforms };
}

/** 뭉게구름의 가로 자리, 높이, 크기 */
const CLOUDS = [[-250, 62, 34], [-225, 108, 26], [-20, 74, 24], [70, 80, 34], [190, 60, 30], [300, 96, 40], [-360, 100, 38]] as const;
const PUFFS = 9;

function createClouds() {
  const puffs = CLOUDS.flatMap(([x, y, radius], cloud) =>
    Array.from({ length: PUFFS }, (_, i) => {
      const across = (i / (PUFFS - 1) - 0.5) * 2, key = cloud * PUFFS + i;
      const size = radius * (0.2 + 0.24 * (1 - across ** 2)) * (0.8 + hash(key, 84) * 0.5);
      return new THREE.SphereGeometry(size, 14, 10)
        .scale(1.25, 0.72, 0.5)
        .translate(x + across * radius * 1.15, y + size * 0.45 + hash(key, 85) * 2, -430 + hash(key, 86) * 10);
    }),
  );
  const geometry = merge(puffs);
  const { normal } = geometry.attributes;
  const colors = new Float32Array(normal.count * 3);
  for (let i = 0; i < normal.count; i++) {
    const light = 0.82 + 0.18 * THREE.MathUtils.clamp(normal.getY(i) * 0.9 + 0.45, 0, 1);
    colors.set([light * 0.985, light * 0.995, light], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, material };
}

/** 한 화면을 그릴 때 창밖에 필요한 것 */
export type SkyFrame = {
  camera: THREE.PerspectiveCamera;
  view: ViewMode;
  /** "동작 줄이기" 설정이면 멈춰 있다 */
  time: number;
  dt: number;
  still: boolean;
  pixelRatio: number;
  /** 거리 1 앞에 있는 길이 1 이 화면에서 차지하는 픽셀. 점의 크기를 정할 때 쓴다 */
  pixelsPerUnit: number;
};

/** 하늘, 해와 달, 별, 구름. 아무리 달려도 가까워지지 않게 카메라를 따라다닌다 */
export function createSky() {
  const group = new THREE.Group();
  const dome = createDome();
  const halo = createHalo();
  const stars = createStars();
  const clouds = createClouds();
  const moonFace = createMoonFace();
  const discMaterial = new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, transparent: true });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), discMaterial);
  disc.renderOrder = -2;
  group.add(dome.mesh, stars.points, halo.mesh, disc, clouds.mesh);

  const toSun: THREE.Vector3 = dome.uniforms.sun.value;
  let palette: Palette | null = null;
  let elevation: number | null = null;

  return {
    group,
    /** 해나 달이 있는 쪽 */
    toSun,
    setPalette(next: Palette, night: boolean) {
      palette = next;
      dome.uniforms.top.value.set(next.sky.top);
      dome.uniforms.low.value.set(next.sky.low);
      dome.uniforms.glow.value.set(next.sky.glow);
      dome.uniforms.power.value = next.sky.glowPower;
      disc.visible = next.disc.visible;
      halo.uniforms.color.value.set(next.sky.glow);
      halo.uniforms.strength.value = next.disc.halo;
      discMaterial.color.set(next.disc.color);
      discMaterial.map = night ? moonFace : null;
      discMaterial.needsUpdate = true;
      clouds.material.color.set(next.clouds.color);
      clouds.material.opacity = next.clouds.opacity;
      stars.points.visible = night;
    },
    update({ camera, view, time, dt, pixelRatio }: SkyFrame) {
      if (!palette) return;
      // 가로로 넓은 화면에서도 해와 달이 화면 안에 들어오게, 높이를 시점에 맞춘다
      const tall = THREE.MathUtils.clamp((1.25 - camera.aspect) / 0.7, 0, 1);
      const wanted = (view === "cutaway" ? THREE.MathUtils.lerp(6.6, 7.4, tall) : 12) * palette.disc.height * RADIANS;
      elevation = elevation === null ? wanted : THREE.MathUtils.lerp(elevation, wanted, 1 - Math.exp(-5 * dt));
      toSun.set(Math.sin(DISC_AZIMUTH) * Math.cos(elevation), Math.sin(elevation), -Math.cos(DISC_AZIMUTH) * Math.cos(elevation));

      const eye = camera.position;
      dome.mesh.position.copy(eye);
      stars.points.position.copy(eye);
      disc.position.copy(eye).addScaledVector(toSun, 560);
      disc.scale.setScalar(palette.disc.size * 1.7);
      disc.lookAt(eye);
      halo.mesh.position.copy(eye).addScaledVector(toSun, 565);
      halo.mesh.scale.setScalar(palette.disc.size * 11);
      halo.mesh.lookAt(eye);
      clouds.mesh.position.x = eye.x + Math.sin(time * 0.004) * 30;
      stars.uniforms.time.value = time % 1000;
      stars.uniforms.pixelRatio.value = pixelRatio;
    },
    dispose: () => moonFace.dispose(),
  };
}
