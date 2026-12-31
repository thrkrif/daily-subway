import { useEffect, useRef, type RefObject } from "react";
import type { CarEngine } from "@/car/engine";
import styles from "./ride.module.css";
import type { Person } from "./useRoom";

/** 겹쳐서 읽을 수 없게 되지 않도록 가까운 승객의 이름만 보인다 */
const MAX_NAMES = 12;

type Props = {
  engine: RefObject<CarEngine | null>;
  myId: string | null;
  people: readonly Person[];
  /** 승객 ID 와 방금 한 말 */
  bubbles: ReadonlyMap<string, string>;
};

/**
 * 머리 위의 이름과 말풍선. 창밖을 보는 승객은 말을 걸어도 바로 보지 못할 수 있어 구름 말풍선으로 알린다.
 * 배경 승객에게는 이름이 없어 실제 승객과 구별된다. 내 이름은 달지 않는다.
 * 이름은 참여자 목록에, 채팅은 채팅 칸에 있어 스크린리더에는 읽지 않는다.
 */
export function Overheads({ engine, myId, people, bubbles }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const heads: { id: string; name: string | null; watching?: boolean }[] = [...people, ...(myId && bubbles.has(myId) ? [{ id: myId, name: null }] : [])];
  const ids = heads.map(({ id }) => id).join();

  useEffect(() => {
    if (!ids) return;
    let frame = requestAnimationFrame(function place() {
      frame = requestAnimationFrame(place);
      const spots = ids.split(",").map((id) => engine.current?.above(id) ?? null);
      const farthest = spots.flatMap((spot) => (spot ? [spot.distance] : [])).sort((a, b) => a - b)[MAX_NAMES - 1] ?? Infinity;
      spots.forEach((spot, i) => {
        const head = root.current?.children[i] as HTMLElement | undefined;
        if (!head) return;
        head.hidden = !spot;
        if (!spot) return;
        head.toggleAttribute("data-far", spot.distance > farthest);
        head.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, -100%)`;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [engine, ids]);

  return (
    <div ref={root} className={styles.overheads} aria-hidden="true">
      {heads.map(({ id, name, watching }) => (
        <div key={id} hidden data-talking={bubbles.has(id) || undefined}>
          {bubbles.has(id) ? <p className={styles.bubble}>{bubbles.get(id)}</p> : watching && <WatchingCloud />}
          {name && <span>{name}</span>}
        </div>
      ))}
    </div>
  );
}

/** 창밖을 구경하는 중 */
function WatchingCloud() {
  return (
    <div className={styles.cloud}>
      <svg viewBox="0 0 84 62">
        <path d="M22 45a13 13 0 0 1-4-25.3a15 15 0 0 1 26-9.7a13 13 0 0 1 21.5 8.5a13.5 13.5 0 0 1-2.5 26.5z" />
        <circle cx="40" cy="51.5" r="3.5" />
        <circle cx="43" cy="58.5" r="2" />
      </svg>
      <b>👀🌆</b>
    </div>
  );
}
