import { useRef, type KeyboardEvent, type ReactNode } from "react";
import styles from "./ride.module.css";
import type { Person } from "./useRoom";

export type PanelTab = "people" | "chat";

type Props = {
  tab: PanelTab;
  onTabChange(tab: PanelTab): void;
  carNumber: number;
  /** 서버가 붙인 내 이름. 아직 연결하지 못했으면 null */
  myName: string | null;
  people: readonly Person[];
  /** 내 이름을 바꾸거나 로그인하는 자리 */
  me: ReactNode;
  /** 차단한 사람 */
  blocked: ReactNode;
  chat: ReactNode;
  onInvite(): void;
};

/** 채팅과 참여자 */
export function Panel({ tab, onTabChange, carNumber, myName, people, me, blocked, chat, onInvite }: Props) {
  const tabList = useRef<HTMLDivElement>(null);
  const tabs: { id: PanelTab; label: ReactNode }[] = [
    { id: "chat", label: "채팅" },
    { id: "people", label: <>참여자 <span className={styles.count}>{people.length + 1}</span></> },
  ];

  function moveTab(e: KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    // 탭이 둘이라 어느 쪽으로 가도 나머지 하나다
    const other = tabs.findIndex(({ id }) => id !== tab);
    onTabChange(tabs[other].id);
    tabList.current?.querySelectorAll<HTMLElement>("[role=tab]")[other].focus();
  }

  return (
    <aside className={styles.panel} aria-label="채팅과 참여자">
      <div className={styles.tabs} role="tablist" aria-label="패널" ref={tabList} onKeyDown={moveTab}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-controls="pane"
            aria-selected={id === tab}
            tabIndex={id === tab ? 0 : -1}
            onClick={() => onTabChange(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <section className={styles.pane} data-tab={tab} role="tabpanel" id="pane" aria-labelledby={`tab-${tab}`}>
        {tab === "people" ? <People {...{ carNumber, myName, people, me, blocked, onInvite }} /> : chat}
      </section>
    </aside>
  );
}

function People({ carNumber, myName, people, me, blocked, onInvite }: Omit<Props, "tab" | "onTabChange" | "chat">) {
  return (
    <>
      {me}
      <ul className={styles.people}>
        <li><span className={styles.name}>{myName ? `${myName} (나)` : "나"}</span><span className={styles.where}>{carNumber}호차</span></li>
        {people.map(({ id, name, carNumber: car, watching }) => (
          <li key={id}><span className={styles.name}>{name}</span><span className={styles.where}>{watching && "창밖 구경 중 · "}{car}호차</span></li>
        ))}
      </ul>
      {people.length === 0 && (
        <div className={styles.empty}>
          <h2>아직 혼자 있어요</h2>
          <p>초대 링크를 보내면 동료가 같은 지하철에 타요. 객차 속 다른 승객은 배경이에요.</p>
          <button type="button" className={`${styles.button} ${styles.ink}`} onClick={onInvite}>초대 링크 복사</button>
        </div>
      )}
      {blocked}
    </>
  );
}
