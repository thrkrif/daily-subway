import * as THREE from "three";
import type { Palette } from "./weather";

/** 윗면에 쌓인 눈이나 젖은 빗물. 재질마다 `apply` 하면 한꺼번에 바뀐다 */
export function createCover() {
  const uniforms = { coverColor: { value: new THREE.Color() }, coverAmount: { value: 0 } };
  return {
    apply<T extends THREE.Material>(material: T): T {
      const compile = material.onBeforeCompile.bind(material);
      const key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        compile(shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = `varying float coverTop;\n${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ncoverTop = smoothstep(.3, .8, normal.y);")}`;
        shader.fragmentShader = `uniform vec3 coverColor; uniform float coverAmount; varying float coverTop;\n${shader.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, coverColor, coverTop * coverAmount);\n#include <opaque_fragment>")}`;
      };
      material.customProgramCacheKey = () => `cover-${key}`;
      return material;
    },
    setPalette({ cover }: Palette) {
      uniforms.coverColor.value.set(cover.color);
      uniforms.coverAmount.value = cover.amount;
    },
  };
}
