"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { canDraw3d, createCarEngine, type CarEngine, type Measure, type Quality } from "@/car/engine";
import { toWorldX, toWorldZ } from "@/car/layout";
import { lookOf, MY_LOOK } from "@/car/look";
import { placeNpcs } from "@/car/npc";
import type { Figure } from "@/car/passengers";
import type { ViewMode } from "@/car/view";
import { line2 } from "@/lines/lines";
import styles from "./ride.module.css";
import { loadQuality, saveQuality } from "./settings";

const QUALITIES: { value: Quality; label: string }[] = [
  { value: "high", label: "높음" },
  { value: "light", label: "가볍게" },
];

/** 처음 서는 자리. 시안과 같다(칸 좌표) */
const START = { x: 13, y: 9 };
const NPC_COUNT = 10;

/** 주소에 `?crowd=100` 을 붙이면 그 수만큼 채우고 화면 속도를 보여 준다. PRD 8장의 화면 속도를 잴 때 쓴다. */
function crowdToMeasure(): number | null {
  const crowd = Number(new URLSearchParams(location.search).get("crowd"));
  return Number.isInteger(crowd) && crowd > 0 ? Math.min(crowd, 200) : null;
}

function createFigures(npcCount: number): [Figure, ...Figure[]] {
  const still = { walking: 0, stride: 0 };
  return [
    { id: "me", look: MY_LOOK, x: toWorldX(START.x), z: toWorldZ(START.y), facing: 0.5, seated: 0, ...still },
    ...placeNpcs(npcCount).map(({ id, x, z, facing, seat }) => ({ id, look: lookOf(id), x, z, facing, seated: seat === null ? 0 : 1, ...still })),
  ];
}

/** 지하철 안(SCR-02) */
export function RideScreen() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<CarEngine>(null);
  const [crowd] = useState(crowdToMeasure);
  const [view, setView] = useState<ViewMode>("cutaway");
  const [quality, setQuality] = useState(loadQuality);
  const [measure, setMeasure] = useState<Measure | null>(null);
  const [supported] = useState(canDraw3d);

  useEffect(() => {
    if (!canvas.current) return;
    const created = createCarEngine({ canvas: canvas.current, line: line2, onMeasure: crowd ? setMeasure : undefined });
    created.setFigures(createFigures(crowd ?? NPC_COUNT));
    engine.current = created;
    return () => {
      engine.current = null;
      created.dispose();
    };
  }, [crowd]);

  useEffect(() => engine.current?.setView(view), [view]);
  useEffect(() => engine.current?.setQuality(quality), [quality]);

  if (!supported) {
    return (
      <main className={styles.notice}>
        <h1>이 브라우저에서는 지하철을 그릴 수 없어요</h1>
        <p>최신 Chrome이나 Safari에서 열어 주세요. 그래도 안 되면 브라우저 설정에서 하드웨어 가속을 켜 주세요.</p>
        <Link href="/">첫 화면으로</Link>
      </main>
    );
  }

  return (
    <main className={styles.ride}>
      <h1 className="visually-hidden">2호선 지하철 안</h1>
      <canvas ref={canvas} className={styles.view} role="img" aria-label="2호선 객차 두 칸. 끌면 둘러보고, 두 손가락이나 휠로 가까이 봐요." />
      {measure && (
        <p className={styles.measure}>
          <b>{Math.round(measure.fps)} fps</b> 승객 {crowd}명 · 삼각형 {(measure.triangles / 10_000).toFixed(1)}만 개 · 그리기 {measure.calls}회
        </p>
      )}
      <div className={styles.tools}>
        <button type="button" aria-pressed={view === "follow"} onClick={() => setView(view === "follow" ? "cutaway" : "follow")}>
          등 뒤 시점
        </button>
        <fieldset>
          <legend>화질</legend>
          {QUALITIES.map(({ value, label }) => (
            <label key={value}>
              <input
                type="radio"
                name="quality"
                checked={quality === value}
                onChange={() => {
                  setQuality(value);
                  saveQuality(value);
                }}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </main>
  );
}
