import type { Metadata } from "next";
import Link from "next/link";
import styles from "./ride.module.css";

export const metadata: Metadata = { title: "오늘의 지하철: 지하철 안" };

/** 지하철 안(SCR-02)은 T-007 부터 채운다. */
export default function RidePage() {
  return (
    <main className={styles.ride}>
      <h1>지하철 안은 준비 중이에요</h1>
      <Link href="/">첫 화면으로</Link>
    </main>
  );
}
