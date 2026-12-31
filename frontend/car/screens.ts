import * as THREE from "three";
import type { StationSign } from "./guide";
import { BENCHES, CAR_TILES, GANGWAY, SIDES, toWorldX, type Side } from "./layout";
import { createSign, SIGN_FONT } from "./sign";
import { onHeader } from "./wallGeometry";

/** 서비스 안내. 광고 자리로 쓰지 않는다(PRD FR-0510) */
const NOTICES = [
  { title: "내릴 때는", text: "근심, 걱정을 두고 내려요", background: "#1f7a3f", ink: "#fff" },
  { title: "오늘의 지하철", text: "초대 링크로 같은 칸에 타요", background: "#f3d36b", ink: "#23200f" },
  { title: "빈자리가 보이면", text: "앉아서 쉬었다 가요", background: "#2c4f86", ink: "#fff" },
];
/** 한 장을 보여 주는 시간. 옆 화면은 한 장씩 어긋난다 */
const SLIDE_SECONDS = 6;
/** 화면을 끼우는 틀보다 조금 앞 */
export const SCREEN_LIFT = 0.028;

/** 천장 화면(역 안내와 서비스 안내)과 연결 통로 화면(서비스 안내) */
export function createScreens() {
  const station = createSign(768, 160, (g, { label, station }: StationSign) => {
    g.fillStyle = "#14100a";
    g.fillRect(0, 0, 768, 160);
    g.fillStyle = "#2fa85a";
    g.fillRect(0, 0, 18, 160);
    g.fillStyle = "#c9a272";
    g.font = `500 38px ${SIGN_FONT}`;
    g.fillText(label, 48, 48);
    g.fillStyle = "#8fe3ab";
    g.font = `800 62px ${SIGN_FONT}`;
    g.fillText(station, 48, 108, 690);
  });
  const wide = NOTICES.map(({ title, text, background, ink }) =>
    createSign(768, 160, (g) => {
      g.fillStyle = background;
      g.fillRect(0, 0, 768, 160);
      g.fillStyle = ink;
      g.font = `800 52px ${SIGN_FONT}`;
      g.fillText(title, 34, 54);
      g.font = `500 38px ${SIGN_FONT}`;
      g.fillText(text, 34, 112);
    }),
  );
  const posters = NOTICES.map(({ title, text, background, ink }) =>
    createSign(384, 352, (g) => {
      g.fillStyle = background;
      g.fillRect(0, 0, 384, 352);
      g.fillStyle = ink;
      g.font = `800 48px ${SIGN_FONT}`;
      g.fillText(title, 32, 76, 320);
      g.font = `500 34px ${SIGN_FONT}`;
      wrap(g, text, 320).forEach((line, i) => g.fillText(line, 32, 152 + i * 48, 320));
    }),
  );

  type Screen = { mesh: THREE.Mesh; slides: THREE.Material[]; offset: number };
  const screens: Screen[] = [];
  const add = (width: number, height: number, slides: THREE.Material[], offset: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), slides[offset % slides.length]);
    screens.push({ mesh, slides, offset });
    return mesh;
  };
  const ceilingSlides = [station, ...wide].map((sign) => sign.material);
  const posterSlides = posters.map((sign) => sign.material);

  /** 큰 창문 위의 기울어 나온 면 */
  const onSide = SIDES.map((side) => ({
    side,
    meshes: CAR_TILES.flatMap((car) =>
      BENCHES.filter(({ priority }) => !priority).map(({ tile, width }, i) => {
        const mesh = add(2.3, 0.44, ceilingSlides, i + (side > 0 ? 2 : 0));
        const { y, z, tilt } = onHeader(side, SCREEN_LIFT);
        mesh.position.set(toWorldX(car + tile + width / 2), y, z);
        mesh.rotation.set(tilt, side > 0 ? Math.PI : 0, 0);
        return mesh;
      }),
    ),
  }));
  /** 두 칸이 만나는 벽에서 통로의 양옆. 칸 안쪽을 본다 */
  const onGangway = ([-1, 1] as Side[]).flatMap((end) =>
    SIDES.map((side, i) => {
      const mesh = add(1.05, 0.96, posterSlides, i + (end > 0 ? 1 : 0));
      mesh.position.set(end < 0 ? GANGWAY.from - 0.012 : GANGWAY.to + 0.012, 1.62, side * 1.2);
      mesh.rotation.y = (end * Math.PI) / 2;
      return mesh;
    }),
  );

  let shown = "", sign: StationSign | null = null, slide = -1;
  return {
    onSide,
    onGangway,
    update(next: StationSign, seconds: number) {
      const key = next.label + next.station;
      if (key !== shown) {
        shown = key;
        sign = next;
        station.paint(next);
      }
      const now = Math.floor(seconds / SLIDE_SECONDS);
      if (now === slide) return;
      slide = now;
      for (const { mesh, slides, offset } of screens) mesh.material = slides[(slide + offset) % slides.length];
    },
    repaint() {
      for (const notice of [...wide, ...posters]) notice.paint();
      if (sign) station.paint(sign);
    },
  };
}

/** 낱말 사이에서 줄을 바꾼다 */
function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
