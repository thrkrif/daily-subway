import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import styles from "./ride.module.css";

const seoulTime = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function SeoulClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(timer);
  }, []);
  return <p className={styles.clock}>서울 <time>{seoulTime.format(now)}</time></p>;
}

type Props = {
  lineName: string;
  settings: ReactNode;
  onInvite(): void;
  onGetOff(e: MouseEvent): void;
};

export function RideHeader({ lineName, settings, onInvite, onGetOff }: Props) {
  return (
    <header className={styles.bar}>
      <Link className={styles.mark} href="/" aria-label="오늘의 지하철 첫 화면" onClick={onGetOff}>
        <Image src="/brand/mark.svg" alt="" width={28} height={28} unoptimized />
        오늘의 지하철
      </Link>
      <h1 className={styles.room}>{lineName}</h1>
      <SeoulClock />
      <div className={styles.actions}>
        {settings}
        <button type="button" className={`${styles.button} ${styles.wideOnly}`} onClick={onInvite}>초대 링크 복사</button>
        <Link className={`${styles.button} ${styles.ink} ${styles.notPhone}`} href="/" onClick={onGetOff}>내리기</Link>
      </div>
    </header>
  );
}
