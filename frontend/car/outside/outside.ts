import * as THREE from "three";
import type { LoopLine } from "@/lines/lines";
import { SIDES } from "../layout";
import { hash } from "../random";
import type { TrainClock, TrainState } from "../trainClock";
import { createWalls } from "./buildings";
import { PALETTES, type Phase } from "./phase";
import { createPlatforms } from "./platform";
import { createRailway } from "./railway";
import { buildBlocks, buildFarShore, buildLand, buildRailPost, buildRooftop, buildTree, buildViaduct, WATER } from "./shapes";
import { createSky, type SkyFrame } from "./sky";
import { createStrip, type StripOptions } from "./strip";
import { buildingAt, KINDS, LAND, ROWS, TREE_LINES, treeAt } from "./town";

const colors = (codes: string[]) => codes.map((code) => new THREE.Color(code));
const LEAF_COLORS = colors(["#7fa673", "#93b27c", "#6d9670", "#a3b57a"]);
/** 아파트, 유리 빌딩, 벽돌 건물의 색 */
const WALL_COLORS = [
  colors(["#ffffff", "#f7eee0", "#e9f0f3", "#fbf4ea"]),
  colors(["#ffffff", "#d9efff", "#cfe3ea", "#e6e4ff"]),
  colors(["#d9a88c", "#e9d3b4", "#c98f78", "#e4dcd0", "#c7b9a8"]),
];
const pick = <T>(list: readonly T[], random: number) => list[Math.floor(random * list.length)];

export type OutsideOptions = { line: LoopLine; clock: TrainClock; lit: THREE.Material; doorTravel: number };

/** 창밖 풍경. 선로 위 위치만으로 정해지므로 같은 방 승객은 같은 풍경을 본다(ARCHITECTURE 4.5) */
export function createOutside({ line, clock, lit, doorTravel }: OutsideOptions) {
  const railway = createRailway(line, clock);
  const group = new THREE.Group();
  const plain = () => new THREE.MeshBasicMaterial({ vertexColors: true });
  const structure = plain(), leaf = plain(), ground = plain();
  const water = new THREE.MeshBasicMaterial();
  const walls = createWalls();
  const sky = createSky();
  const platforms = createPlatforms(lit, line.stations);

  const river = new THREE.Mesh(new THREE.PlaneGeometry(1200, 400).rotateX(-Math.PI / 2), water);
  river.position.y = WATER;
  group.add(sky.group, platforms.group, river, new THREE.Mesh(buildViaduct(), structure), new THREE.Mesh(buildFarShore(), structure));

  const strips = createStrips().map((options) => createStrip(railway.length, options));
  group.add(...strips.map((strip) => strip.mesh));

  function createStrips(): StripOptions[] {
    const blocks = buildBlocks(), tree = buildTree(), rooftop = buildRooftop(), post = buildRailPost();
    const land: StripOptions = {
      geometry: buildLand(), material: ground, gap: 30, range: 270,
      place: (_, track) => (railway.isRiver(track) ? null : { x: 0, y: LAND, z: 0, scale: [30.5, 1, 1] }),
    };
    const perSide = SIDES.flatMap((side): StripOptions[] => [
      { geometry: post, material: structure, gap: 3, range: 60, place: () => ({ x: 0, y: -1.6, z: side * 4.3, scale: [1, 1, 1] }) },
      ...([0, 1] as const).map((lineIndex): StripOptions => ({
        geometry: tree, material: leaf, gap: TREE_LINES[lineIndex].gap, range: 90,
        place(index, track) {
          const at = railway.isRiver(track) ? null : treeAt(lineIndex, side, index);
          return at && { x: at.x, y: LAND, z: at.z, scale: [at.size, at.size, at.size], color: pick(LEAF_COLORS, at.tone) };
        },
      })),
      ...ROWS.flatMap((row): StripOptions[] => {
        const { gap, range, share } = row;
        // 강 건너편의 먼 건물은 한강에서도 보인다
        const at = (index: number, track: number) => (share === 1 && railway.isRiver(track) ? null : buildingAt(row, side, index));
        const buildings = KINDS.map((kind): StripOptions => ({
          geometry: blocks[kind], material: (share === 1 ? walls.near : walls.far)[kind], gap, range, share,
          place(index, track) {
            const building = at(index, track);
            if (building?.kind !== kind) return null;
            const { x, z, width, height, depth, tone } = building;
            return { x, y: LAND, z, scale: [width, height, depth], color: pick(WALL_COLORS[kind], tone) };
          },
        }));
        if (!row.roof) return buildings;
        return [...buildings, {
          geometry: rooftop, material: structure, gap, range, share,
          place(index, track) {
            const building = at(index, track);
            if (!building) return null;
            const size = 0.75 + building.tone * 0.4;
            return { x: building.x - 0.4, y: LAND + building.height, z: building.z, scale: [size, size, size] };
          },
        }];
      }),
    ]);
    return [land, ...perSide];
  }

  return {
    group,
    setPhase(phase: Phase) {
      const palette = PALETTES[phase];
      sky.setPalette(palette, phase === "night");
      walls.setPhase(phase, palette.building);
      water.color.set(palette.water);
      ground.color.set(palette.land);
      leaf.color.set(palette.tree);
      structure.color.set(palette.structure);
    },
    /** `track` 은 보여 줄 선로 위 위치. "동작 줄이기" 설정이면 열차의 위치와 다르다 */
    update(train: TrainState, track: number, frame: SkyFrame) {
      for (const strip of strips) strip.move(track);
      platforms.update(train.nextStation, (station) => railway.distance(track, clock.stationTracks[station]), train.doors * doorTravel);
      sky.update(frame);
    },
    /** 건물 사이로 들어오는 햇빛의 비율. 한강에서는 가리는 것이 없다 */
    sunlight(track: number) {
      if (railway.isRiver(track)) return 1;
      const at = track / 11, index = Math.floor(at), t = at - index;
      return 0.45 + 0.6 * THREE.MathUtils.lerp(hash(index, 70), hash(index + 1, 70), t * t * (3 - 2 * t));
    },
    repaintSigns: platforms.repaint,
    dispose() {
      walls.dispose();
      sky.dispose();
    },
  };
}
