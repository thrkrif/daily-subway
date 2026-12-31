import type { Blocked } from "@/api/moderation";
import styles from "./ride.module.css";

type Props = {
  items: readonly Blocked[];
  /** 목록을 불러오지 못했다. 이때는 차단한 사람도 보인다 */
  failed: boolean;
  onRetry(): void;
  onUnblock(person: Blocked): void;
};

/** 차단한 사람. 아무도 없으면 그리지 않는다 */
export function BlockList({ items, failed, onRetry, onUnblock }: Props) {
  if (failed) {
    return (
      <p role="status" className={styles.logEmpty}>
        차단 목록을 불러오지 못해 차단한 사람이 보일 수 있어요. <button type="button" className={styles.more} onClick={onRetry}>다시 불러오기</button>
      </p>
    );
  }
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="blocked" className={styles.blocked}>
      <h2 id="blocked">차단한 사람</h2>
      <ul className={styles.people}>
        {items.map((person) => (
          <li key={person.publicId}>
            <span className={styles.name}>{person.name}</span>
            <button type="button" className={styles.button} aria-label={`${person.name} 차단 풀기`} onClick={() => onUnblock(person)}>풀기</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
