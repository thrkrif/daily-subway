import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/app/_ui/Dialog";
import ui from "@/app/_ui/ui.module.css";
import styles from "./member.module.css";
import { reasonOf } from "./reasons";

type Props = {
  /** 거절되면 던진다 */
  onLeave(): Promise<void>;
  onClose(): void;
};

/** 무엇이 지워지는지 알리고 한 번 더 묻는다(FR-0105) */
export function LeaveDialog({ onLeave, onClose }: Props) {
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");

  async function leave() {
    if (leaving) return;
    setLeaving(true);
    setError("");
    try {
      await onLeave();
    } catch (e) {
      setError(reasonOf(e, "탈퇴하지 못했어요. 잠시 뒤에 다시 해 주세요"));
      setLeaving(false);
    }
  }

  return (
    <Dialog title="정말 탈퇴할까요?" onClose={onClose}>
      <ul className={styles.erased}>
        <li>이름, 오늘 보낸 채팅, 차단 목록이 바로 지워지고 되돌릴 수 없어요.</li>
        <li>모든 기기에서 로그아웃되고, 타고 있던 지하철에서 내려요.</li>
        <li>신고된 채팅은 누가 썼는지 지운 채 신고된 때부터 30일까지 남아요.</li>
        <li>다시 로그인하면 새로 가입돼요.</li>
      </ul>
      <p><Link href="/privacy">개인정보 처리방침</Link>에서 자세히 볼 수 있어요.</p>
      <div className={ui.actions}>
        <button type="button" className={`${ui.button} ${ui.ink}`} onClick={onClose}>그만두기</button>
        <button type="button" className={ui.button} onClick={leave}>탈퇴하기</button>
      </div>
      <p role="status" className={styles.leaveError}>{error}</p>
    </Dialog>
  );
}
