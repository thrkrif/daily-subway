import * as THREE from "three";
import type { SkyFrame } from "./sky";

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

  return {
    mesh,
    setOpacity(opacity: number) {
      mesh.visible = opacity > 0;
      uniforms.opacity.value = opacity;
    },
    update({ camera }: SkyFrame) {
      const { clamp, lerp, degToRad } = THREE.MathUtils;
      const tall = clamp((1.25 - camera.aspect) / 0.7, 0, 1);
      // 꼭대기의 높이와 반지름(도). 화면 모양에 맞춰 하늘에 들어오게 한다
      const top = lerp(8.4, 11.6, tall), radius = lerp(17, 11.5, tall);
      const elevation = degToRad(top - radius), azimuth = degToRad(-23), away = 540;
      mesh.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(away).add(camera.position);
      mesh.lookAt(camera.position);
      mesh.scale.setScalar(away * Math.tan(degToRad(radius)));
    },
  };
}
