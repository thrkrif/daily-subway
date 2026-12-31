import * as THREE from "three";
import type { SkyFrame } from "./sky";

/** 꼭대기의 높이, 반지름, 좌우 방향(도) */
type Arc = { top: number; radius: number; azimuth: number };

/** 비 오는 낮에 뜨는 무지개. 하늘처럼 카메라를 따라다닌다 */
export function createRainbow() {
  const uniforms = { opacity: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      uniform float opacity; varying vec2 at;
      void main() {
        float band = (length(at) - .85) / .14;
        if (band < 0. || band > 1.) discard;
        vec3 color = clamp(abs(mod((1. - band) * 4.5 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        float edge = smoothstep(0., .3, band) * smoothstep(1., .7, band) * smoothstep(-.05, .45, at.y);
        gl_FragColor = vec4(mix(color, vec3(1.), .25), opacity * edge);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), material);
  mesh.renderOrder = -2.5;
  mesh.frustumCulled = false;
  mesh.visible = false;

  let arc: Arc | null = null;

  return {
    mesh,
    setOpacity(opacity: number) {
      mesh.visible = opacity > 0;
      uniforms.opacity.value = opacity;
    },
    update({ camera, view, dt }: SkyFrame) {
      const { clamp, damp, lerp, degToRad } = THREE.MathUtils;
      const tall = clamp((1.25 - camera.aspect) / 0.7, 0, 1);
      // 시점과 화면 모양에 맞춰 하늘에 들어오게 하고, 시점이 바뀌면 천천히 옮긴다
      const wanted = view === "window" ? { top: 16.5, radius: lerp(27, 15, tall), azimuth: 3 } : { top: lerp(8.4, 11.6, tall), radius: lerp(17, 11.5, tall), azimuth: -23 };
      arc ??= wanted;
      arc = { top: damp(arc.top, wanted.top, 5, dt), radius: damp(arc.radius, wanted.radius, 5, dt), azimuth: damp(arc.azimuth, wanted.azimuth, 5, dt) };
      const { radius } = arc;
      const elevation = degToRad(arc.top - radius), azimuth = degToRad(arc.azimuth), away = 540;
      mesh.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(away).add(camera.position);
      mesh.lookAt(camera.position);
      mesh.scale.setScalar(away * Math.tan(degToRad(radius)));
    },
  };
}
