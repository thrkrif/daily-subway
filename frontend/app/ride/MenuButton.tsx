import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Icon } from "./icons";
import styles from "./ride.module.css";

type Props = {
  icon: ComponentProps<typeof Icon>["name"];
  label: string;
  /** 감싸는 요소, 버튼, 열리는 칸의 모습 */
  classNames: { root: string; button: string; menu: string };
  pressed?: boolean;
  shortcut?: string;
  children: ReactNode;
};

/** 버튼과 그 옆에 열리는 칸. Esc 를 누르거나 바깥을 누르면 닫힌다 */
export function MenuButton({ icon, label, classNames, pressed, shortcut, children }: Props) {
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
      className={classNames.root}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        // 이 칸만 닫고 창밖 구경은 그대로 둔다
        e.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        className={classNames.button}
        aria-expanded={open}
        aria-controls={id}
        aria-pressed={pressed}
        aria-keyshortcuts={shortcut}
        onClick={() => setOpen(!open)}
      >
        <Icon name={icon} />
        <span>{label}</span>
      </button>
      {open && <div id={id} className={`${styles.menu} ${classNames.menu}`}>{children}</div>}
    </div>
  );
}
