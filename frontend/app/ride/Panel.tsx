import { useRef, type KeyboardEvent, type ReactNode } from "react";
import styles from "./ride.module.css";

export type PanelTab = "people" | "chat";

type Props = {
  tab: PanelTab;
  onTabChange(tab: PanelTab): void;
  carNumber: number;
  onInvite(): void;
};

/** 참여자와 채팅 */
export function Panel({ tab, onTabChange, carNumber, onInvite }: Props) {
  const tabList = useRef<HTMLDivElement>(null);
  const tabs: { id: PanelTab; label: ReactNode }[] = [
    { id: "people", label: <>참여자 <span className={styles.count}>1</span></> },
    { id: "chat", label: "채팅" },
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
    <aside className={styles.panel} aria-label="참여자와 채팅">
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
      <section className={styles.pane} role="tabpanel" id="pane" aria-labelledby={`tab-${tab}`}>
        {tab === "people" ? <People carNumber={carNumber} onInvite={onInvite} /> : <Chat />}
      </section>
    </aside>
  );
}

function People({ carNumber, onInvite }: Pick<Props, "carNumber" | "onInvite">) {
  return (
    <>
      <ul className={styles.people}>
        <li><span className={styles.name}>나</span><span className={styles.where}>{carNumber}호차</span></li>
      </ul>
      <div className={styles.empty}>
        <h2>아직 혼자 있어요</h2>
        <p>초대 링크를 보내면 동료가 같은 지하철에 타요. 객차 속 다른 승객은 배경이에요.</p>
        <button type="button" className={`${styles.button} ${styles.ink}`} onClick={onInvite}>초대 링크 복사</button>
      </div>
    </>
  );
}

/** 채팅은 T-017 에서 만든다 */
function Chat() {
  return <p className={styles.logEmpty}>채팅은 준비 중이에요.</p>;
}
