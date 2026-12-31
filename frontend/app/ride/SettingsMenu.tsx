import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import styles from "./ride.module.css";

/** 설정 버튼과 그 아래로 열리는 칸. Esc 를 누르거나 바깥을 누르면 닫힌다 */
export function SettingsMenu({ children }: { children: ReactNode }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      ref={root}
      className={styles.settings}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        // 설정만 닫고 창밖 구경은 그대로 둔다
        e.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <Icon name="settings" />
        <span>설정</span>
      </button>
      {open && <div id={id} className={styles.settingsMenu}>{children}</div>}
    </div>
  );
}
