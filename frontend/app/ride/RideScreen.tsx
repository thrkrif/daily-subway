"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createCabin, type Cabin } from "@/car/cabin";
import { canDraw3d, createCarEngine, type CarEngine, type Measure, type Quality } from "@/car/engine";
import type { ViewMode } from "@/car/view";
import { line2 } from "@/lines/lines";
import { Choice } from "./Choice";
import styles from "./ride.module.css";
import { loadNpcCount, loadQuality, NPC_COUNTS, saveNpcCount, saveQuality, type NpcCount } from "./settings";

const QUALITIES: { value: Quality; label: string }[] = [
  { value: "high", label: "높음" },
  { value: "light", label: "가볍게" },
];
const NPC_OPTIONS = NPC_COUNTS.map((value) => ({ value, label: `${value}명` }));

/** 주소에 `crowd=100` 을 붙이면 그 수만큼 채우고 화면 속도를 보여 준다. PRD 8장의 화면 속도를 잴 때 쓴다. */
function crowdToMeasure(): number | null {
  const crowd = Number(new URLSearchParams(location.search).get("crowd"));
  return Number.isInteger(crowd) && crowd > 0 ? Math.min(crowd, 200) : null;
}

/** 지하철 안(SCR-02) */
export function RideScreen() {
  const [supported] = useState(canDraw3d);
  return supported ? <Ride /> : <Unsupported />;
}

function Unsupported() {
  return (
    <main className={styles.notice}>
      <h1>이 브라우저에서는 지하철을 그릴 수 없어요</h1>
      <p>최신 Chrome이나 Safari에서 열어 주세요. 그래도 안 되면 브라우저 설정에서 하드웨어 가속을 켜 주세요.</p>
      <Link href="/">첫 화면으로</Link>
    </main>
  );
}

function Ride() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cabin = useRef<Cabin>(null);
  const engine = useRef<CarEngine>(null);
  const [crowd] = useState(crowdToMeasure);
  const [view, setView] = useState<ViewMode>("cutaway");
  const [quality, setQuality] = useState(loadQuality);
  const [npcCount, setNpcCount] = useState(loadNpcCount);
  /** 처음에는 null. 앉거나 일어선 뒤에만 스크린리더에 알린다 */
  const [sitting, setSitting] = useState<boolean | null>(null);
  const [measure, setMeasure] = useState<Measure | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const newCabin = createCabin({ npcCount: 0, onSeatChange: (seat) => setSitting(seat !== null) });
    const newEngine = createCarEngine({ canvas: canvas.current, line: line2, cabin: newCabin, onMeasure: crowd ? setMeasure : undefined });
    cabin.current = newCabin;
    engine.current = newEngine;
    return () => newEngine.dispose();
  }, [crowd]);

  useEffect(() => cabin.current?.setNpcCount(crowd ?? npcCount), [crowd, npcCount]);
  useEffect(() => engine.current?.setView(view), [view]);
  useEffect(() => engine.current?.setQuality(quality), [quality]);

  function chooseNpcCount(count: NpcCount) {
    setNpcCount(count);
    saveNpcCount(count);
  }

  function chooseQuality(next: Quality) {
    setQuality(next);
    saveQuality(next);
  }

  return (
    <main className={styles.ride}>
      <h1 className="visually-hidden">2호선 지하철 안</h1>
      <canvas
        ref={canvas}
        className={styles.view}
        tabIndex={0}
        role="application"
        aria-label="2호선 객차 두 칸. 방향키로 걷고 Space로 앉거나 일어나요."
      />
      <p role="status" className="visually-hidden">{sitting === null ? "" : sitting ? "자리에 앉았어요." : "자리에서 일어났어요."}</p>
      {measure && (
        <p className={styles.measure}>
          <b>{Math.round(measure.fps)} fps</b> 승객 {crowd}명 · 삼각형 {(measure.triangles / 10_000).toFixed(1)}만 개 · 그리기 {measure.calls}회
        </p>
      )}
      <div className={styles.tools}>
        <button type="button" onClick={() => cabin.current?.toggleSeat()}>{sitting ? "일어서기" : "앉기"}</button>
        <button type="button" aria-pressed={view === "follow"} onClick={() => setView(view === "follow" ? "cutaway" : "follow")}>
          등 뒤 시점
        </button>
        <Choice legend="배경 승객" options={NPC_OPTIONS} value={crowd ? null : npcCount} onChange={chooseNpcCount} />
        <Choice legend="화질" options={QUALITIES} value={quality} onChange={chooseQuality} />
      </div>
    </main>
  );
}
