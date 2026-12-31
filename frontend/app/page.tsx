import styles from "./page.module.css";

/** 첫 화면(SCR-01)은 T-005 에서 옮긴다. */
export default function HomePage() {
  return (
    <main className={styles.home}>
      <img src="/brand/mark.svg" alt="" width={56} height={56} />
      <h1>오늘의 지하철</h1>
      <p>오늘도 당신의 하루를 응원합니다.</p>
    </main>
  );
}
