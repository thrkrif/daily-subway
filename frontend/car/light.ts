import * as THREE from "three";
import type { Palette } from "./outside/weather";

const SHADOW_WIDTH = 28;

/** 창으로 드는 해(밤에는 달)와 객차 안의 등 */
export function createLight() {
  const group = new THREE.Group();
  const insideColor = new THREE.Color();
  const inside = new THREE.HemisphereLight("#ffffff", "#e4dfd6");
  const sun = new THREE.DirectionalLight();
  let fullSun = 0;
  /** 아직 비추지 않았으면 null */
  let sunlight: number | null = null;

  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -SHADOW_WIDTH / 2, right: SHADOW_WIDTH / 2, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.mapSize.set(2048, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  group.add(inside, sun, sun.target);

  return {
    group,
    setPalette(palette: Palette) {
      sun.color.set(palette.sun.color);
      fullSun = palette.sun.intensity;
      insideColor.set(palette.inside.color);
      inside.color.copy(insideColor);
      inside.intensity = palette.inside.intensity;
    },
    /** 불꽃의 빛이 객차 안을 옅게 물들인다 */
    setFlash(color: THREE.Color | null) {
      inside.color.copy(insideColor);
      if (color) inside.color.lerp(color, 0.1);
    },
    /** `share` 는 건물에 가리지 않고 들어오는 햇빛의 비율 */
    setSunlight(share: number, dt: number) {
      sunlight = sunlight === null ? share : THREE.MathUtils.lerp(sunlight, share, 1 - Math.exp(-6 * dt));
      sun.intensity = fullSun * sunlight;
    },
    /** 그림자는 보고 있는 곳 둘레에만 만든다. 그림자 한 점 크기로 끊어 옮겨 떨리지 않게 한다 */
    follow(x: number) {
      const texel = SHADOW_WIDTH / sun.shadow.mapSize.width;
      const snapped = Math.round(x / texel) * texel;
      sun.position.set(snapped - 5, 9.4, -10.5);
      sun.target.position.set(snapped, 0, 0);
    },
    castShadow(on: boolean) {
      sun.castShadow = on;
    },
  };
}
