import { useState, type FormEvent, type RefObject } from "react";
import type { ApiError } from "@/api/request";
import { lengthOf, reasonOf } from "@/app/_member/reasons";
import styles from "../ride.module.css";

/** PRD P-03 */
const MAX_LENGTH = 60;

const seoulDateTime = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

const REASONS = {
  CHAT_SUSPENDED: ({ details }: ApiError) => `${seoulDateTime.format(new Date(String(details.until)))}까지 채팅할 수 없어요`,
  CHAT_RATE_LIMITED: ({ retryAfter }: ApiError) => (retryAfter ? `조금 천천히요. ${retryAfter}초 뒤에 보낼 수 있어요` : "조금 천천히 보내 주세요"),
  NOT_IN_ROOM: () => "지하철에 다시 연결하고 있어요. 잠시 뒤에 보내 주세요",
  NAME_REQUIRED: () => "참여자 탭에서 이름을 먼저 정해 주세요",
};

type Props = {
  input: RefObject<HTMLInputElement | null>;
  onSend(content: string): Promise<void>;
};

export function ChatForm({ input, onSend }: Props) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const length = lengthOf(text);
  const problem = length > MAX_LENGTH ? `${MAX_LENGTH}자까지 보낼 수 있어요 (지금 ${length}자)` : error;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending || length === 0 || length > MAX_LENGTH) return;
    setSending(true);
    setError("");
    try {
      await onSend(text);
      setText("");
    } catch (e) {
      setError(reasonOf(e, "보내지 못했어요. 잠시 뒤에 다시 보내 주세요", REASONS));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div>
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="메시지"
          aria-describedby="say-note"
          aria-invalid={problem !== ""}
          placeholder="메시지 입력"
          autoComplete="off"
          enterKeyHint="send"
          readOnly={sending}
        />
        <button type="submit" className={`${styles.button} ${styles.ink}`}>보내기</button>
      </div>
      <p id="say-note" role="status">{problem}</p>
    </form>
  );
}
