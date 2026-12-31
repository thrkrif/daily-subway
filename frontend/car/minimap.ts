import type { Figure } from "./figure";
import { BENCHES, CAR_TILES, DOORS, GANGWAY, SIDES, toTileX, toTileY } from "./layout";

/** 그림판의 크기. 화면에는 절반 크기로 보여 또렷하게 한다 */
export const MINIMAP = { width: 320, height: 72 } as const;

const COLOR = { outside: "#dfe5ea", floor: "#ffffff", wall: "#8b9199", door: "#e8cf83", seat: "#5d92cf", priority: "#d67d75", other: "#7a828c", me: "#1f7a3f" };
const SCALE = MINIMAP.width / 59;
const TOP = MINIMAP.height / 2 - 9 * SCALE;

/** 두 칸을 위에서 본 그림. 첫 승객이 나다 */
export function drawMinimap(g: CanvasRenderingContext2D, figures: readonly Figure[]) {
  const rect = (color: string, x: number, y: number, width: number, height: number) => {
    g.fillStyle = color;
    g.fillRect(x * SCALE, TOP + y * SCALE, width * SCALE, height * SCALE);
  };
  g.fillStyle = COLOR.outside;
  g.fillRect(0, 0, MINIMAP.width, MINIMAP.height);
  const gangway = toTileX(GANGWAY.from);
  rect(COLOR.wall, gangway, 7.7, toTileX(GANGWAY.to) - gangway, 2.6);
  for (const car of CAR_TILES) {
    rect(COLOR.wall, car + 0.6, 4.6, 27.8, 8.8);
    rect(COLOR.floor, car + 1, 5, 27, 8);
    for (const side of SIDES) {
      const y = side < 0 ? 5 : 11.9;
      for (const door of DOORS) rect(COLOR.door, car + door, side < 0 ? 4.6 : 12.9, 2, 0.5);
      for (const { tile, width, priority } of BENCHES) rect(priority ? COLOR.priority : COLOR.seat, car + tile, y, width, 1.1);
    }
  }
  rect(COLOR.floor, gangway - 0.5, 8, toTileX(GANGWAY.to) - gangway + 1, 2);

  const dot = ({ x, z }: Figure, color: string, radius: number) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(toTileX(x) * SCALE, TOP + toTileY(z) * SCALE, radius, 0, Math.PI * 2);
    g.fill();
  };
  const [me, ...others] = figures;
  others.forEach((figure) => dot(figure, COLOR.other, 3.5));
  if (!me) return;
  dot(me, COLOR.floor, 7.5);
  dot(me, COLOR.me, 5.5);
}
