import { useEffect, useRef, type RefObject } from "react";
import type { CarEngine } from "@/car/engine";
import styles from "./ride.module.css";
import type { Person } from "./useRoom";

/** 겹쳐서 읽을 수 없게 되지 않도록 가까운 승객만 보인다 */
const MAX_TAGS = 12;

/** 다른 승객의 머리 위 이름. 배경 승객에게는 없어 실제 승객과 구별된다. 목록이 패널에 있어 스크린리더에는 읽지 않는다 */
export function NameTags({ engine, people }: { engine: RefObject<CarEngine | null>; people: readonly Person[] }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!people.length) return;
    let frame = requestAnimationFrame(function place() {
      frame = requestAnimationFrame(place);
      const spots = people.map(({ id }) => engine.current?.above(id) ?? null);
      const farthest = spots.flatMap((spot) => (spot ? [spot.distance] : [])).sort((a, b) => a - b)[MAX_TAGS - 1] ?? Infinity;
      spots.forEach((spot, i) => {
        const tag = root.current?.children[i] as HTMLElement | undefined;
        if (!tag) return;
        tag.hidden = !spot || spot.distance > farthest;
        if (spot) tag.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, -100%)`;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [engine, people]);

  return (
    <div ref={root} className={styles.tags} aria-hidden="true">
      {people.map(({ id, name }) => <span key={id} hidden>{name}</span>)}
    </div>
  );
}
