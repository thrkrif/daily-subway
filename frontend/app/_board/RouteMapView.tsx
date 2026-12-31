import type { RouteMap, Stop } from "./routeMap";
import styles from "./board.module.css";

/** 갈아타는 노선의 공식 색 */
const LINE_COLORS: Record<string, string> = {
  1: "#0052A4", 2: "#00A84D", 3: "#EF7C1C", 4: "#00A5DE", 5: "#996CAC", 6: "#CD7C2F", 7: "#747F00", 8: "#E6186C", 9: "#BDB092",
  경의: "#77C4A3", 우이: "#B0CE18", 의정: "#FDA600", 인천2: "#ED8B00", 인천1: "#7CA8D5", 경춘: "#0C8E72", 공항: "#0090D2", 수인: "#FABE00",
  신분: "#D4003B", 경강: "#003DA5", 서해: "#81A914", 에버: "#56AD2D", 신림: "#6789CA", GTX: "#9A6292",
};
const DARK_TEXT = ["수인", "경의", "9", "우이", "의정"];

const TONE_CLASS: Record<string, string> = { "line-1": styles["rm--1"], "line-sb": styles["rm--sb"] };

export function RouteMapView({ map, tone }: { map: RouteMap; tone: string }) {
  return (
    <svg className={TONE_CLASS[tone]} viewBox={map.viewBox} role="img" aria-label={map.description}>
      {map.river && (
        <>
          <path className={styles.rm__river} d={map.river.path} />
          <text className={styles["rm__river-name"]} {...map.river.name} textAnchor="middle">한강</text>
        </>
      )}
      {map.paths.map((d) => <path key={d} className={styles.rm__line} d={d} />)}
      {map.river?.bridges.map(({ name, x, y, anchor }) => (
        <text key={name} className={styles.rm__bridge} x={x} y={y} textAnchor={anchor}>{name}</text>
      ))}
      {map.stops.map((stop) => <StopMark key={stop.name} stop={stop} />)}
    </svg>
  );
}

function StopMark({ stop }: { stop: Stop }) {
  const { x, y, r, named, express, chips } = stop;
  return (
    <>
      {express && <circle className={styles.rm__express} cx={x} cy={y} r={r + 3.5} />}
      <circle className={named ? `${styles.rm__stop} ${styles["rm__stop--named"]}` : styles.rm__stop} cx={x} cy={y} r={r} />
      {chips?.lines.map((line, i) => <Chip key={line} line={line} x={chips.x + chips.ux * i * 17} y={chips.y + chips.uy * i * 17} />)}
      <StopName stop={stop} />
    </>
  );
}

function Chip({ line, x, y }: { line: string; x: number; y: number }) {
  const width = line.length > 1 ? 8 + line.length * 8.5 : 16;
  return (
    <>
      <rect x={x - width / 2} y={y - 8} width={width} height={16} rx={8} fill={LINE_COLORS[line]} />
      <text
        className={DARK_TEXT.includes(line) ? `${styles.rm__chip} ${styles["rm__chip--dark"]}` : styles.rm__chip}
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {line}
      </text>
    </>
  );
}

function StopName({ stop: { name, x, y, named, label } }: { stop: Stop }) {
  const className = named ? styles.rm__name : `${styles.rm__name} ${styles["rm__name--minor"]}`;
  if (label.kind === "level") {
    return <text className={className} x={label.x} y={label.y} textAnchor={label.anchor} dominantBaseline={label.baseline}>{name}</text>;
  }
  const above = label.kind === "above";
  const tx = above ? x - 2 : x + 2;
  const ty = above ? y - 14 : y + 14;
  return (
    <text
      className={className}
      x={tx}
      y={ty}
      textAnchor={above ? undefined : "end"}
      dominantBaseline={above ? undefined : "hanging"}
      transform={`rotate(-55 ${tx} ${ty})`}
    >
      {name}
    </text>
  );
}
