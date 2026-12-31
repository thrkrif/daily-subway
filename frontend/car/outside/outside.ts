import * as THREE from "three";
import type { LoopLine } from "@/lines/lines";
import { SIDES } from "../layout";
import { hash } from "../random";
import type { TrainClock } from "../trainClock";
import { createFacades, createWalls } from "./buildings";
import type { RiverEvent } from "./choice";
import { createCover } from "./cover";
import { createFalling } from "./falling";
import { createLandmarks } from "./landmarks";
import type { Phase } from "./phase";
import { createPlatforms } from "./platform";
import { createRainbow } from "./rainbow";
import type { Railway } from "./railway";
import type { RideState } from "./ride";
import { buildBlocks, buildFarShore, buildLand, buildRailPost, buildRooftop, buildShoreLamp, buildTree, buildViaduct } from "./shapes";
import { createShow } from "./show";
import { createSky, type SkyFrame } from "./sky";
import { createStrip, type StripOptions } from "./strip";
import { buildingAt, KINDS, LAND, ROWS, shoreTreeAt, TREE_LINES, treeAt, type Tree } from "./town";
import { createReflection, createWater } from "./water";
import type { Palette } from "./weather";

const colors = (codes: string[]) => codes.map((code) => new THREE.Color(code));
const LEAF_COLORS = colors(["#7fa673", "#93b27c", "#6d9670", "#a3b57a"]);
/** 아파트, 유리 빌딩, 벽돌 건물의 색 */
const WALL_COLORS = [
  colors(["#ffffff", "#f7eee0", "#e9f0f3", "#fbf4ea"]),
  colors(["#ffffff", "#d9efff", "#cfe3ea", "#e6e4ff"]),
  colors(["#d9a88c", "#e9d3b4", "#c98f78", "#e4dcd0", "#c7b9a8"]),
];
const FAR_SHARE = 0.13;
/** 강 한가운데에서 이보다 멀면 강이 보이지 않아 그리지 않는다 */
const RIVER_REACH = 1000;

const pick = <T>(list: readonly T[], random: number) => list[Math.floor(random * list.length)];

export type OutsideOptions = { line: LoopLine; clock: TrainClock; railway: Railway; doorTravel: number };

/** 강물에 비치거나, 한강 풍경에서 감출 것을 구분해 적은 칸 */
type SceneStrip = StripOptions & { onLand?: boolean; mirrored?: boolean };

/** 창밖 풍경. 선로 위 위치만으로 정해지므로 같은 방 승객은 같은 풍경을 본다(ARCHITECTURE 4.5) */
export function createOutside({ line, clock, railway, doorTravel }: OutsideOptions) {
  const group = new THREE.Group();
  const cover = createCover();
  const plain = () => cover.apply(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const structure = plain(), leaf = plain(), ground = plain();
  /** 해가 지면 켜지는 불빛 */
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const facades = createFacades();
  const walls = createWalls(facades, cover);
  const sky = createSky();
  const water = createWater(sky.toSun);
  const reflection = createReflection();
  const landmarks = createLandmarks(railway, { structure, glow }, facades, cover);
  const platforms = createPlatforms(cover.apply(new THREE.MeshLambertMaterial({ vertexColors: true })), line.stations);
  const rainbow = createRainbow(), falling = createFalling(), show = createShow();

  const farShore = new THREE.Mesh(buildFarShore(), structure);
  const strips = describeStrips().map(({ onLand = false, mirrored = false, ...options }) => ({ ...createStrip(railway.length, options), onLand, mirrored }));
  reflection.add(farShore, ...strips.filter((strip) => strip.mirrored).map((strip) => strip.mesh), ...landmarks.meshes);
  group.add(sky.group, platforms.group, water.mesh, reflection.group, new THREE.Mesh(buildViaduct(), structure), farShore);
  group.add(...strips.map((strip) => strip.mesh), ...landmarks.meshes);
  group.add(rainbow.mesh, falling.points, ...show.inSky);
  reflection.group.add(...show.inWater);
  let highQuality = true;

  function describeStrips(): SceneStrip[] {
    const blocks = buildBlocks(), tree = buildTree(), rooftop = buildRooftop(), post = buildRailPost();
    const planted = ({ x, z, size, tone }: Tree) => ({ x, y: LAND, z, scale: [size, size, size] as const, color: pick(LEAF_COLORS, tone) });
    const land: SceneStrip = {
      onLand: true, geometry: buildLand(), material: ground, gap: 30, range: 270,
      place: (_, track) => (railway.isRiver(track) ? null : { x: 0, y: LAND, z: 0, scale: [30.5, 1, 1] }),
    };
    const shore: SceneStrip[] = [
      {
        mirrored: true, geometry: tree, material: leaf, gap: 5.5, range: 280, share: FAR_SHARE,
        place(index) {
          const at = shoreTreeAt(index);
          return at && planted(at);
        },
      },
      { mirrored: true, geometry: buildShoreLamp(), material: glow, gap: 8, range: 280, share: FAR_SHARE, place: () => ({ x: 0, y: LAND + 4.2, z: -152.8, scale: [1, 1, 1] }) },
    ];
    const perSide = SIDES.flatMap((side): SceneStrip[] => [
      { geometry: post, material: structure, gap: 3, range: 60, place: () => ({ x: 0, y: -1.6, z: side * 4.3, scale: [1, 1, 1] }) },
      ...([0, 1] as const).map((lineIndex): SceneStrip => ({
        onLand: true, geometry: tree, material: leaf, gap: TREE_LINES[lineIndex].gap, range: 90,
        place(index, track) {
          const at = railway.isRiver(track) ? null : treeAt(lineIndex, side, index);
          return at && planted(at);
        },
      })),
      ...ROWS.flatMap((row): SceneStrip[] => {
        const { gap, range, share } = row;
        const onLand = share === 1;
        // 강 건너편의 먼 건물은 한강에서도 보인다
        const at = (index: number, track: number) => (onLand && railway.isRiver(track) ? null : buildingAt(row, side, index));
        const buildings = KINDS.map((kind): SceneStrip => ({
          onLand, mirrored: !onLand && side < 0,
          geometry: blocks[kind], material: (onLand ? walls.near : walls.far)[kind], gap, range, share,
          place(index, track) {
            const building = at(index, track);
            if (building?.kind !== kind) return null;
            const { x, z, width, height, depth, tone } = building;
            return { x, y: LAND, z, scale: [width, height, depth], color: pick(WALL_COLORS[kind], tone) };
          },
        }));
        if (!row.roof) return buildings;
        return [...buildings, {
          onLand, geometry: rooftop, material: structure, gap, range, share,
          place(index, track) {
            const building = at(index, track);
            if (!building) return null;
            const size = 0.75 + building.tone * 0.4;
            return { x: building.x - 0.4, y: LAND + building.height, z: building.z, scale: [size, size, size] };
          },
        }];
      }),
    ]);
    return [land, ...shore, ...perSide];
  }

  return {
    group,
    setPalette(phase: Phase, palette: Palette) {
      cover.setPalette(palette);
      rainbow.setOpacity(palette.rainbow);
      falling.set(palette.falling);
      sky.setPalette(palette, phase === "night");
      walls.setPhase(phase, palette.building);
      water.setPalette(palette);
      landmarks.setPhase(phase, palette);
      glow.visible = phase === "evening" || phase === "night";
      ground.color.set(palette.land);
      leaf.color.set(palette.tree);
      structure.color.set(palette.structure);
    },
    /** 화질. 낮으면 강물에 비친 모습을 빼고 눈과 비를 줄인다 */
    setHighQuality(high: boolean) {
      highQuality = high;
      falling.setLight(!high);
    },
    /** 한강 행사가 열리면 그 빛을 돌려준다 */
    update(ride: RideState, nextStation: number, event: RiverEvent, frame: SkyFrame) {
      const { track, river } = ride;
      const cruising = river !== null;
      for (const strip of strips) {
        strip.mesh.visible = !(cruising && strip.onLand);
        strip.move(track);
      }
      platforms.group.visible = !cruising;
      platforms.update(nextStation, (station) => railway.distance(track, clock.stationTracks[station]), ride.doors * doorTravel);
      sky.update(frame);
      rainbow.update(frame);
      falling.update(ride, frame);
      landmarks.move(ride, frame.time);
      water.flow(frame.time, track);
      water.mesh.visible = cruising || railway.rivers.some(({ middle }) => Math.abs(railway.distance(middle, track)) < RIVER_REACH);
      const flash = show.play(cruising ? event : "none", frame);
      water.setFlash(flash, frame.camera.position);
      reflection.group.visible = highQuality && water.mesh.visible;
      if (reflection.group.visible) reflection.follow();
      return flash;
    },
    /** 건물 사이로 들어오는 햇빛의 비율. 한강에서는 가리는 것이 없다 */
    sunlight({ track, river }: RideState) {
      if (river !== null || railway.isRiver(track)) return 1;
      const at = track / 11, index = Math.floor(at), t = at - index;
      return 0.45 + 0.6 * THREE.MathUtils.lerp(hash(index, 70), hash(index + 1, 70), t * t * (3 - 2 * t));
    },
    repaintSigns: platforms.repaint,
    dispose() {
      facades.dispose();
      water.dispose();
      sky.dispose();
    },
  };
}
