"use client";

import dynamic from "next/dynamic";
import styles from "./ride.module.css";

/** 객차는 브라우저에서만 그린다. 3D 라이브러리는 지하철을 탈 때 받는다. */
export const RideLoader = dynamic(() => import("./RideScreen").then((m) => m.RideScreen), {
  ssr: false,
  loading: () => <main className={styles.notice}><p role="status">지하철이 들어오는 중이에요.</p></main>,
});
