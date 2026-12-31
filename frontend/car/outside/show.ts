import * as THREE from "three";
import type { RiverEvent } from "./choice";
import { createDrones } from "./drones";
import { createFireworks } from "./fireworks";
import type { SkyFrame } from "./sky";
import { stageFor, type Flash } from "./stage";

/** 한강 행사. 하늘에 하나, 강물에 비친 것 하나를 같은 도형으로 그린다 */
export function createShow() {
  const fireworks = createFireworks(), drones = createDrones();
  const twice = ({ geometry, material }: { geometry: THREE.BufferGeometry; material: THREE.Material }) =>
    [0, 1].map(() => {
      const points = new THREE.Points(geometry, material);
      points.frustumCulled = false;
      points.renderOrder = -0.5;
      points.visible = false;
      return points;
    });
  const fire = twice(fireworks), fleet = twice(drones);
  let playing: RiverEvent = "none";

  return {
    inSky: [fire[0], fleet[0]],
    inWater: [fire[1], fleet[1]],
    /** 행사가 내는 빛을 돌려준다. 열리지 않으면 null */
    play(event: RiverEvent, frame: SkyFrame): Flash | null {
      if (event !== playing) {
        playing = event;
        if (event === "fireworks") fireworks.reset();
        if (event === "drones") drones.reset();
      }
      const stage = stageFor(frame.view, frame.camera);
      const flash = event === "fireworks" ? fireworks.update(frame, stage) : event === "drones" ? drones.update(frame, stage, fleet) : null;
      for (const points of fire) points.visible = event === "fireworks";
      for (const points of fleet) points.visible = event === "drones" && flash !== null;
      return flash;
    },
  };
}
