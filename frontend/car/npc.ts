import { CAR_TILES, seats, toWorldX } from "./layout";
import { hash } from "./random";

export type Npc = { id: string; x: number; z: number; facing: number; seat: number | null };

/** 서 있을 자리는 60개를 넘으면 의자가 모자라지 않아도 더 앉히지 않는다 */
const MAX_SEATED = 60;

/** 배경 승객을 놓는다. 서버는 모르고 내 화면에만 있다(PRD 4장 규칙). */
export function placeNpcs(count: number): Npc[] {
  const seated = Math.min(Math.round(count * (count > 20 ? 0.5 : 0.8)), MAX_SEATED);
  const order = seats.map((_, i) => i).sort((a, b) => hash(a, 3) - hash(b, 3));

  return Array.from({ length: count }, (_, i) => {
    const id = `npc-${i}`;
    if (i < seated) {
      const seat = order[i];
      const { x, z, side } = seats[seat];
      return { id, x, z, facing: side < 0 ? 0 : Math.PI, seat };
    }
    const car = CAR_TILES[i % CAR_TILES.length];
    return {
      id,
      x: toWorldX(car + 1.5 + hash(i, 10) * 26),
      z: (hash(i, 11) * 2 - 1) * 1.2,
      facing: hash(i, 12) * Math.PI * 2,
      seat: null,
    };
  });
}
