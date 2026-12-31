import Link from "next/link";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { Icon } from "./icons";
import styles from "./ride.module.css";

type ToolProps = {
  icon: ComponentProps<typeof Icon>["name"];
  label: string;
  /** 켜고 끄는 도구가 켜져 있는지. 눌러서 한 번 하는 일이면 뺀다 */
  pressed?: boolean;
  shortcut?: string;
  onClick(): void;
};

function Tool({ icon, label, pressed, shortcut, onClick }: ToolProps) {
  return (
    <button type="button" className={styles.tool} aria-pressed={pressed} aria-keyshortcuts={shortcut} onClick={onClick}>
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );
}

/** 도구 막대. `children` 은 칸이 열리는 도구 */
export function Dock({ tools, children, onGetOff }: { tools: ToolProps[]; children?: ReactNode; onGetOff(e: MouseEvent): void }) {
  return (
    <nav className={styles.dock} aria-label="도구">
      {tools.map((tool) => <Tool key={tool.icon} {...tool} />)}
      {children}
      <Link className={`${styles.tool} ${styles.phoneOnly}`} href="/" onClick={onGetOff}>
        <Icon name="getOff" />
        <span>내리기</span>
      </Link>
    </nav>
  );
}
