import * as THREE from "three";
import { FINISH } from "./finish";
import { BENCHES, CAR_TILES, HALF_WIDTH, SIDES, TILE, toWorldX, type Side } from "./layout";
import { Parts, type Span } from "./parts";

const fromWall = (side: Side) => (distance: number) => side * (HALF_WIDTH + distance);

/** 모든 의자의 시작과 끝, 칸 수 */
export const benches = CAR_TILES.flatMap((car) =>
  BENCHES.map(({ tile, width, priority }) => ({
    a: toWorldX(car + tile),
    b: toWorldX(car + tile + width),
    width,
    priority,
  })),
);

/** 벽이 사라져도 남는 방석과 받침. 받침을 안으로 들여 방석이 떠 보이게 한다 */
export function buildSeats() {
  const p = new Parts();
  for (const side of SIDES) {
    const z = fromWall(side);
    for (const { a, b, width, priority } of benches) {
      p.box([a + 0.05, b - 0.05], [0.01, 0.24], [z(-0.34), z(0)], FINISH.heater);
      for (const y of [0.07, 0.12, 0.17]) p.box([a + 0.16, b - 0.16], [y, y + 0.022], [z(-0.345), z(-0.33)], FINISH.slot);
      p.box([a + 0.02, b - 0.02], [0.225, 0.295], [z(-0.555), z(0)], FINISH.seatShell, 0.03);
      for (let i = 0; i < width; i++) {
        const x: Span = [a + i * TILE + 0.035, a + (i + 1) * TILE - 0.035];
        p.box(x, [0.27, 0.385], [z(-0.545), z(-0.06)], priority ? FINISH.priorityCushion : FINISH.cushion, 0.055);
      }
    }
  }
  return p.build();
}

/** 벽에 붙은 등받이. 조금 뒤로 기울고, 자리 사이가 솟아 있다 */
export function addBackrests(p: Parts, side: Side) {
  const z = fromWall(side);
  for (const { a, b, width, priority } of benches) {
    p.box([a + 0.02, b - 0.02], [0.28, 0.905], [z(-0.055), z(0.02)], FINISH.seatShell, 0.03);
    for (let i = 0; i < width; i++) {
      const back = new Parts().box([-TILE / 2 + 0.045, TILE / 2 - 0.045], [-0.21, 0.21], [-0.05, 0.05], priority ? FINISH.prioritySeat : FINISH.seat, 0.05).build();
      back.deleteAttribute("color").deleteAttribute("gloss");
      p.add(back.rotateX(side * 0.09).translate(a + (i + 0.5) * TILE, 0.645, z(-0.085)), priority ? FINISH.prioritySeat : FINISH.seat);
    }
    for (let i = 1; i < width; i++) p.box([a + i * TILE - 0.014, a + i * TILE + 0.014], [0.36, 0.84], [z(-0.1), z(0)], FINISH.seatShell, 0.013);
  }
}

/** 의자 끝의 비치는 칸막이 */
export function buildPartitions(side: Side) {
  const p = new Parts();
  const z = fromWall(side);
  for (const { a, b } of benches) {
    for (const x of [a + 0.03, b - 0.03]) p.box([x - 0.008, x + 0.008], [0.44, 1.26], [z(-0.6), z(-0.04)], FINISH.partition);
  }
  return p.build();
}

export function addSeatPoles(p: Parts, side: Side, top: number) {
  const z = fromWall(side);
  for (const { a, b } of benches) {
    for (const x of [a + 0.03, b - 0.03]) {
      p.pole(x, [0.02, top], z(-0.62), 0.019, FINISH.steel);
      for (const y of [0.43, 1.27]) p.beam([x, y, z(-0.62)], [x, y, z(0)], 0.014, FINISH.steel);
      p.add(new THREE.CylinderGeometry(0.034, 0.04, 0.02, 12).translate(x, 0.012, z(-0.62)), FINISH.steel);
    }
  }
}
