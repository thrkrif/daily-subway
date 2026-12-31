"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { line1, line2, suinbundang } from "@/lines/lines";
import { Account } from "../_member/Account";
import { loadRide } from "../ride/loadRide";
import styles from "./board.module.css";
import { routeMaps } from "./routeMap";
import { RouteMapView } from "./RouteMapView";

const LINES = { line2, line1, suinbundang };
type LineKey = keyof typeof LINES;
const LINE_KEYS = Object.keys(LINES) as LineKey[];

const PRELOAD_AFTER_MS = 800;
const PHOTO_WIDTHS = [960, 1280, 1920, 2560];

/** 첫 화면(SCR-01). 노선은 모두 구경할 수 있고, 열린 노선만 탈 수 있다. */
export function Board() {
  const [lineKey, setLineKey] = useState<LineKey>("line2");
  const line = LINES[lineKey];
  const map = routeMaps[lineKey];
  const { photo } = line;

  useEffect(() => {
    document.title = `오늘의 지하철: ${line.name}`;
  }, [line.name]);

  const router = useRouter();
  useEffect(() => {
    // 첫 화면의 글과 사진을 먼저 받게 조금 기다린다
    const timer = setTimeout(() => {
      router.prefetch("/ride");
      // 미리 받지 못해도 탈 때 다시 받는다
      loadRide().catch(() => {});
    }, PRELOAD_AFTER_MS);
    return () => clearTimeout(timer);
  }, [router]);

  /** 페이지를 새로 열지 않고 탄다. 미리 받아 둔 것을 그대로 쓴다 */
  function getOn(e: FormEvent) {
    e.preventDefault();
    router.push(`/ride?line=${lineKey}`);
  }

  return (
    <>
      <header className={styles.top}>
        <div className={styles.top__in}>
          <Mark className={styles.top__mark} current />
          <Account />
        </div>
      </header>

      <main>
        <section className={styles.hero} data-tone={line.tone}>
          <div className={styles.hero__text}>
            <div className={styles.hero__title}>
              <span className={styles.badge} data-long={line.badge.length > 2 ? "" : undefined} aria-hidden="true">{line.badge}</span>
              <h1>{line.name}</h1>
            </div>
            <p className={styles.hero__lead}>매일 붐비는 출퇴근길, 반복되는 하루의 무게는 여기 털어두고 내리세요.</p>
            <p className={styles.hero__cheer}>오늘도 당신의 하루를 응원합니다.</p>

            <form className={styles.ticket} action="/ride" method="get" onSubmit={getOn}>
              <fieldset className={styles.ticket__lines}>
                <legend>노선</legend>
                {LINE_KEYS.map((key) => (
                  <label key={key}>
                    <input type="radio" name="line" value={key} checked={key === lineKey} onChange={() => setLineKey(key)} />
                    <span>{LINES[key].name}{!LINES[key].open && <> <small>준비 중</small></>}</span>
                  </label>
                ))}
              </fieldset>

              <fieldset className={styles.ticket__later} disabled>
                <legend>방향, 타는 역, 시간은 준비 중이에요</legend>
                <div className={styles.later__dir} role="radiogroup" aria-label="방향">
                  <label><input type="radio" name="dir" value="inner" /><span>{line2.dirs.inner}</span></label>
                  <label><input type="radio" name="dir" value="outer" /><span>{line2.dirs.outer}</span></label>
                </div>
                <label><span>타는 역</span><select name="from"><option>준비 중</option></select></label>
                <label><span>시간</span><select name="time"><option>준비 중</option></select></label>
              </fieldset>

              <button className={styles.ticket__go} type="submit" disabled={!line.open}>
                {line.open ? "지하철 타기" : `${line.name}은 준비 중이에요`}
              </button>
            </form>
          </div>

          <figure className={styles.hero__photo}>
            <div className={styles.hero__frame} data-slot="hero">
              <img
                src={`/${photo.base}-1280.jpg`}
                srcSet={PHOTO_WIDTHS.map((w) => `/${photo.base}-${w}.jpg ${w}w`).join(", ")}
                sizes="(max-width: 60rem) 100vw, 60vw"
                alt={photo.alt}
                style={{ objectPosition: photo.position }}
              />
            </div>
          </figure>
        </section>

        <section className={styles.map} aria-labelledby="map-title">
          <div className={styles.map__head}>
            <h2 id="map-title">{map.title}</h2>
          </div>
          <figure className={styles.map__figure}>
            <p className={styles.map__hint}>옆으로 밀어서 모든 역을 볼 수 있어요</p>
            <div className={styles.map__scroll} tabIndex={0} role="region" aria-label="노선도, 옆으로 밀어서 보기">
              <RouteMapView key={lineKey} map={map} tone={line.tone} />
            </div>
            <ul className={styles.map__legend}>
              <li><i className={styles["lg-transfer"]} />갈아탈 수 있는 노선</li>
              {map.stops.some((stop) => stop.express) && (
                <li><i className={styles["lg-express"]} />급행 정차역 (평일 출퇴근 시간 일부 열차, 2020년 안내판 기준)</li>
              )}
            </ul>
          </figure>
        </section>
      </main>

      <footer className={styles.foot}>
        <div className={styles.foot__in}>
          <Mark className={styles.foot__mark} />
          <p><Link href="/privacy">개인정보 처리방침</Link></p>
          <p>소요시간: 서울교통공사 「역간거리 및 소요시간」 (2024-08-10)</p>
          <p>사진: <a href={photo.credit.href}>{photo.credit.by}</a>, {photo.credit.license}, 위키미디어 공용</p>
        </div>
      </footer>
    </>
  );
}

function Mark({ className, current }: { className: string; current?: boolean }) {
  return (
    <Link className={className} href="/" aria-current={current ? "page" : undefined}>
      <img src="/brand/mark.svg" alt="" width={28} height={28} />오늘의 지하철
    </Link>
  );
}
