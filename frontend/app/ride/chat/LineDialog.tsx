import { useState } from "react";
import type { ChatLine } from "@/api/chat";
import { reportChat, type Blocked } from "@/api/moderation";
import { reasonOf } from "@/app/_member/reasons";
import { Dialog } from "@/app/_ui/Dialog";
import ui from "@/app/_ui/ui.module.css";
import styles from "../ride.module.css";

const NAME_REQUIRED = () => "참여자 탭에서 이름을 먼저 정해 주세요";
const REPORT_REASONS = { NAME_REQUIRED, ALREADY_REPORTED: () => "이미 신고한 채팅이에요", NOT_FOUND: () => "이미 지워진 채팅이에요" };
const BLOCK_REASONS = { NAME_REQUIRED, NOT_FOUND: () => "이미 탈퇴한 사람이에요" };

type Props = {
  line: ChatLine;
  /** 거절되면 던진다 */
  onBlock(person: Blocked): Promise<void>;
  onClose(): void;
};

/** 다른 사람의 채팅을 신고하거나 그 사람을 차단한다 */
export function LineDialog({ line: { id, publicId, name, content }, onBlock, onClose }: Props) {
  const [reported, setReported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function attempt(work: () => Promise<unknown>, reason: (error: unknown) => string) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      await work();
    } catch (error) {
      setNote(reason(error));
    } finally {
      setBusy(false);
    }
  }

  const report = () =>
    attempt(async () => {
      await reportChat(id);
      setReported(true);
      setNote("신고했어요. 관리자가 확인할게요");
    }, (error) => reasonOf(error, "신고하지 못했어요. 잠시 뒤에 다시 해 주세요", REPORT_REASONS));

  const block = () =>
    attempt(() => onBlock({ publicId, name }), (error) => reasonOf(error, "차단하지 못했어요. 잠시 뒤에 다시 해 주세요", BLOCK_REASONS));

  return (
    <Dialog title={`${name}의 채팅`} onClose={onClose}>
      <blockquote className={styles.quote}>{content}</blockquote>
      <p>차단하면 이 사람의 모습과 채팅이 내 화면에서 사라져요. 참여자 탭에서 언제든 풀 수 있어요.</p>
      <div className={ui.actions}>
        {!reported && <button type="button" className={ui.button} onClick={report}>신고하기</button>}
        <button type="button" className={ui.button} onClick={block}>차단하기</button>
        <button type="button" className={ui.button} onClick={onClose}>닫기</button>
      </div>
      <p role="status" className={styles.dialogNote}>{note}</p>
    </Dialog>
  );
}
