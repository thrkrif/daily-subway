import { useEffect, useId, useState } from "react";
import { announce, nearbyStops } from "@/car/guide";
import type { ServerClock } from "@/car/serverClock";
import { createTrainClock } from "@/car/trainClock";
import { line2 } from "@/lines/lines";
import styles from "./ride.module.css";
import { loadGuideOpen, saveGuideOpen } from "./settings";

const trainClock = createTrainClock(line2);
const REFRESH_MS = 250;

/** 천장 LED. 역 안내를 보여 주고, 누르면 노선을 펼치거나 접는다(PRD FR-0506) */
export function StationGuide({ clock }: { clock: ServerClock }) {
  const id = useId();
  const [train, setTrain] = useState(() => trainClock.at(clock.now()));
  const [open, setOpen] = useState(loadGuideOpen);

  useEffect(() => {
    const timer = setInterval(() => setTrain(trainClock.at(clock.now())), REFRESH_MS);
    return () => clearInterval(timer);
  }, [clock]);

  const { main, sub, short, spoken } = announce(train, line2.stations);
  const text = open ? { main, sub } : short;
  return (
    <div className={styles.guide} data-open={open || undefined}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          saveGuideOpen(!open);
        }}
      >
        <span className={styles.guideText}>
          <span>{text.main}</span>
          <span>{text.sub}</span>
        </span>
        <span className="visually-hidden">{open ? "노선 접기" : "노선 펼치기"}</span>
      </button>
      <p role="status" className="visually-hidden">{spoken}</p>
      <ol id={id} className={styles.route} hidden={!open} aria-label="앞뒤 역">
        {nearbyStops(train, line2.stations).map(({ station, state }) => (
          <li key={station} data-state={state} aria-current={state === "here" || state === "next" ? "location" : undefined}>{station}</li>
        ))}
      </ol>
    </div>
  );
}
