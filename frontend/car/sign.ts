import * as THREE from "three";

export const SIGN_FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';

/** 글자를 그려 넣는 판. `paint` 를 다시 부르면 글자가 바뀐다. */
export function createSign<T extends unknown[]>(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D, ...args: T) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return {
    material: new THREE.MeshBasicMaterial({ map: texture }),
    paint(...args: T) {
      const g = canvas.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, width, height);
      g.textBaseline = "middle";
      draw(g, ...args);
      texture.needsUpdate = true;
    },
  };
}
