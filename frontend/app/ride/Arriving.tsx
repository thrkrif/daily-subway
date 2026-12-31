import styles from "./ride.module.css";

/** 객차를 준비하는 동안 화면을 덮는다 */
export function Arriving() {
  return (
    <div className={styles.arriving}>
      <p role="status">지하철이 들어오는 중이에요</p>
      <div className={styles.track} aria-hidden="true"><i /></div>
    </div>
  );
}
