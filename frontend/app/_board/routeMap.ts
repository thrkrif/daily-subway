import { line1, line2, suinbundang } from "@/lines/lines";

/** 이름을 다는 자리. 가로줄은 역이 빽빽해 이름을 기울인다. */
type Label =
  | { kind: "above" | "below" }
  | { kind: "level"; x: number; y: number; anchor: "start" | "middle" | "end"; baseline: "alphabetic" | "central" | "hanging" };

export type Stop = {
  name: string;
  x: number;
  y: number;
  r: number;
  /** 굵게 쓰는 역. 갈아타는 역과 길잡이가 되는 역 */
  named: boolean;
  express: boolean;
  label: Label;
  /** 갈아타는 노선 표시. 첫 표시의 자리와 다음 표시가 놓이는 방향 */
  chips?: { x: number; y: number; ux: number; uy: number; lines: readonly string[] };
};

export type RouteMap = {
  viewBox: string;
  title: string;
  description: string;
  paths: string[];
  stops: Stop[];
  river?: { path: string; name: { x: number; y: number }; bridges: { name: string; x: number; y: number; anchor: "start" | "end" }[] };
};

/** 브라우저마다 다른 삼각함수의 끝자리가 미리 그린 HTML 과 어긋나지 않게 한다. */
const round = (n: number) => Math.round(n * 100) / 100;

function chipsAt(x: number, y: number, ux: number, uy: number, gap: number, lines?: readonly string[]): Stop["chips"] {
  return lines && { x: round(x + ux * gap), y: round(y + uy * gap), ux: round(ux), uy: round(uy), lines };
}

function transfersOf(line: { transfers: object }, name: string): readonly string[] | undefined {
  return (line.transfers as Record<string, readonly string[]>)[name];
}

/** 2호선: 경기장 모양의 순환선. 역 사이 간격은 실제 소요시간에 비례한다. */
function buildLine2(): RouteMap {
  const L = 230, R = 770, CY = 220, RAD = 150;
  const straight = R - L, arc = Math.PI * RAD, perimeter = 2 * straight + 2 * arc;
  const onArc = (cx: number, a: number) => ({ x: cx + RAD * Math.cos(a), y: CY + RAD * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
  // 서쪽 끝에서 시계 방향으로 한 바퀴
  const parts = [
    { length: arc / 2, at: (u: number) => onArc(L, Math.PI + u * (Math.PI / 2)) },
    { length: straight, at: (u: number) => ({ x: L + u * straight, y: CY - RAD, nx: 0, ny: -1 }) },
    { length: arc, at: (u: number) => onArc(R, -Math.PI / 2 + u * Math.PI) },
    { length: straight, at: (u: number) => ({ x: R - u * straight, y: CY + RAD, nx: 0, ny: 1 }) },
    { length: arc / 2, at: (u: number) => onArc(L, Math.PI / 2 + u * (Math.PI / 2)) },
  ];
  const point = (distance: number) => {
    let s = distance % perimeter;
    for (const part of parts) {
      if (s <= part.length) return part.at(s / part.length);
      s -= part.length;
    }
    return parts[0].at(0);
  };

  const { stations, run } = line2;
  const gaps = stations.map((_, i) => run[stations[(i + 1) % stations.length]]);
  const total = gaps.reduce((a, b) => a + b, 0);
  let passed = 0;
  const distances = gaps.map((gap) => {
    const distance = (passed / total) * perimeter;
    passed += gap;
    return distance;
  });
  const middleAfter = (name: string) => {
    const i = stations.indexOf(name);
    return point((distances[i] + (distances[i + 1] ?? perimeter)) / 2);
  };

  // 한강은 서쪽에서 당산철교, 동쪽에서 잠실철교 아래를 지난다
  const [west, east] = line2.river.inner.map(middleAfter);
  const NAMED = ["당산", "합정", "홍대입구", "신촌", "시청", "동대문역사문화공원", "왕십리", "건대입구", "잠실", "삼성", "강남", "사당", "서울대입구", "신림", "구로디지털단지", "신도림"];

  return {
    viewBox: "0 0 1000 440",
    title: `2호선 순환선, ${stations.length}개 역`,
    description: "2호선 순환선 노선도. 시청, 왕십리, 잠실, 강남, 사당, 신도림, 홍대입구를 지나 한 바퀴 돌아요.",
    paths: [`M ${L} ${CY - RAD} H ${R} A ${RAD} ${RAD} 0 0 1 ${R} ${CY + RAD} H ${L} A ${RAD} ${RAD} 0 0 1 ${L} ${CY - RAD} Z`],
    river: {
      path:
        `M -20 ${round(west.y + 36)} C 120 ${round(west.y + 30)}, ${round(west.x - 40)} ${round(west.y)}, ${round(west.x)} ${round(west.y)} ` +
        `S 420 ${CY + 14}, 520 ${CY + 20} S ${round(east.x - 40)} ${round(east.y)}, ${round(east.x)} ${round(east.y)} S 980 ${round(east.y + 30)}, 1020 ${round(east.y + 36)}`,
      name: { x: 500, y: CY + 54 },
      bridges: [
        { name: "당산철교", x: round(west.x + 20), y: round(west.y + 4), anchor: "start" },
        { name: "잠실철교", x: round(east.x - 20), y: round(east.y + 4), anchor: "end" },
      ],
    },
    stops: stations.map((name, i) => {
      const { x, y, nx, ny } = point(distances[i]);
      const transfers = transfersOf(line2, name);
      const named = NAMED.includes(name) || transfers !== undefined;
      let label: Label;
      if (ny < -0.95) label = { kind: "above" };
      else if (ny > 0.95) label = { kind: "below" };
      else {
        label = {
          kind: "level",
          x: round(x + nx * 18),
          y: round(y + ny * 18),
          anchor: Math.abs(nx) < 0.35 ? "middle" : nx > 0 ? "start" : "end",
          baseline: ny < -0.35 ? "alphabetic" : ny > 0.35 ? "hanging" : "central",
        };
      }
      return { name, x: round(x), y: round(y), r: named ? 6 : 4, named, express: false, label, chips: chipsAt(x, y, -nx, -ny, 20, transfers) };
    }),
  };
}

/** 1호선: 연천에서 청량리까지 간 뒤 되돌아와 구로에서 인천과 신창으로 갈라진다. */
function buildLine1(): RouteMap {
  const L = 200, R = 940, A = 60, B = 230, C = 360, D = 520;
  type Row = { name: string; x: number; y: number; side: "above" | "below" | "spur" };
  const row = (names: readonly string[], y: number, x0: number, x1: number, side: Row["side"]): Row[] =>
    names.map((name, i) => ({ name, x: x0 + (i / (names.length - 1)) * (x1 - x0), y, side }));
  const turn = line1.trunk.indexOf("청량리") + 1;
  const rows = [
    ...row(line1.trunk.slice(0, turn), A, 40, R, "above"),
    ...row(line1.trunk.slice(turn), B, R, L, "above"),
    ...row(line1.gyeongin, C, L, R, "below"),
    ...row(line1.gyeongbu, D, L, R, "below"),
  ];
  const find = (name: string) => rows.find((s) => s.name === name)!;
  const spurs = line1.spurs.map(({ from, to }): Row => ({ name: to, x: find(from).x, y: find(from).y - 48, side: "spur" }));
  const guro = round(find("구로").x);
  const [rB, rC, rD] = [(B - A) / 2, (C - B) / 2, (D - B) / 2];
  const NAMED = ["연천", "소요산", "동두천", "의정부", "도봉산", "창동", "광운대", "청량리", "동대문", "종로3가", "시청", "서울역", "용산", "노량진", "영등포", "신도림", "구로", "온수", "부천", "부평", "주안", "동인천", "인천", "가산디지털단지", "금정", "안양", "수원", "병점", "오산", "평택", "천안", "온양온천", "신창", "광명", "서동탄"];
  const ENDS = ["연천", "인천", "신창", "광명", "서동탄"];
  const stops = [...rows, ...spurs];

  return {
    viewBox: "0 0 1000 620",
    title: `1호선, ${stops.length}개 역`,
    description: "1호선 노선도. 연천에서 의정부, 청량리, 서울역을 지나 구로에서 인천 방면과 신창 방면으로 갈라져요. 금천구청에서 광명, 병점에서 서동탄으로 가는 지선이 있어요.",
    paths: [
      `M 40 ${A} H ${R} A ${rB} ${rB} 0 0 1 ${R} ${B} H ${L}`,
      `M ${guro} ${B} A ${rC} ${rC} 0 0 0 ${L} ${C} H ${R}`,
      `M ${guro} ${B} A ${rD} ${rD} 0 0 0 ${L} ${D} H ${R}`,
      ...spurs.map((s) => `M ${round(s.x)} ${s.y + 48} V ${s.y}`),
    ],
    stops: stops.map(({ name, x, y, side }) => {
      const transfers = transfersOf(line1, name);
      const named = NAMED.includes(name) || transfers !== undefined;
      return {
        name,
        x: round(x),
        y,
        r: ENDS.includes(name) ? 8 : named ? 6 : 4,
        named,
        express: false,
        label: side === "spur" ? { kind: "level", x: round(x + 14), y, anchor: "start", baseline: "central" } : { kind: side },
        chips: chipsAt(x, y, 0, side === "above" ? 1 : -1, 22, transfers),
      };
    }),
  };
}

/** 수인분당선: 옆으로 누운 U 모양. 소요시간 자료가 없어 역 사이를 고르게 둔다. */
function buildSuinbundang(): RouteMap {
  const W = 40, E = 860, TOP = 120, BOTTOM = 360, CY = (TOP + BOTTOM) / 2, RAD = (BOTTOM - TOP) / 2;
  const { stations } = suinbundang;
  const bendStart = stations.indexOf("수원"), bendEnd = stations.indexOf("한대앞"), last = stations.length - 1;
  const NAMED = ["청량리", "왕십리", "선릉", "수서", "모란", "서현", "정자", "죽전", "기흥", "수원", "한대앞", "안산", "오이도", "인천논현", "송도", "인천"];

  return {
    viewBox: "0 0 1000 440",
    title: `수인분당선, ${stations.length}개 역`,
    description: "수인분당선 노선도. 청량리에서 왕십리, 선릉, 수서, 정자, 수원을 지나 한대앞, 오이도, 송도를 거쳐 인천까지 가요.",
    paths: [`M ${W} ${TOP} H ${E} A ${RAD} ${RAD} 0 0 1 ${E} ${BOTTOM} H ${W}`],
    stops: stations.map((name, i) => {
      const named = NAMED.includes(name);
      let x: number, y: number, label: Label, ux = 0, uy: number;
      if (i <= bendStart) {
        [x, y, uy, label] = [W + (i / bendStart) * (E - W), TOP, 1, { kind: "above" }];
      } else if (i <= bendEnd) {
        const a = -Math.PI / 2 + ((i - bendStart) / (bendEnd - bendStart)) * Math.PI;
        const nx = Math.cos(a), ny = Math.sin(a);
        [x, y, ux, uy] = [E + RAD * nx, CY + RAD * ny, -nx, -ny];
        label = { kind: "level", x: round(x + nx * 16), y: round(y + ny * 16), anchor: "start", baseline: "central" };
      } else {
        [x, y, uy, label] = [E - ((i - bendEnd) / (last - bendEnd)) * (E - W), BOTTOM, -1, { kind: "below" }];
      }
      return {
        name,
        x: round(x),
        y: round(y),
        r: i === 0 || i === last ? 8 : named ? 6 : 4,
        named,
        express: suinbundang.express.includes(name),
        label,
        chips: chipsAt(x, y, ux, uy, 22, transfersOf(suinbundang, name)),
      };
    }),
  };
}

export const routeMaps = { line2: buildLine2(), line1: buildLine1(), suinbundang: buildSuinbundang() };
