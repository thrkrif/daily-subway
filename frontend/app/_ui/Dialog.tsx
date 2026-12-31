import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./ui.module.css";

type Props = {
  title: string;
  /** Esc 를 눌러도 부른다 */
  onClose(): void;
  children: ReactNode;
};

/** 화면을 덮는 대화 상자. 그려져 있는 동안 열려 있다 */
export function Dialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  // 화면에서 빠지기 전에 닫아야 브라우저가 초점을 누르던 버튼으로 돌려놓는다
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={id}
      // 뒤에 있는 화면의 단축키가 함께 눌리지 않게 한다
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
}
