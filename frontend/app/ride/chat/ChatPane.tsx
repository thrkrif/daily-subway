import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { ChatLine } from "@/api/chat";
import type { Me } from "@/api/me";
import type { Blocked } from "@/api/moderation";
import { NameForm } from "@/app/_member/NameForm";
import styles from "../ride.module.css";
import { ChatForm } from "./ChatForm";
import { LineDialog } from "./LineDialog";
import type { Chat } from "./useChat";

const seoulTime = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** 맨 아래에서 이만큼 안에 있으면 새 채팅을 따라 내려간다 */
const NEAR_END = 40;

type Props = {
  chat: Chat;
  /** 아직 모르면 undefined, 로그인하지 않았으면 null */
  me: Me | null | undefined;
  input: RefObject<HTMLInputElement | null>;
  onRename(name: string): Promise<void>;
  onLogin(): void;
  /** 거절되면 던진다 */
  onBlock(person: Blocked): Promise<void>;
};

export function ChatPane({ chat, me, input, onRename, onLogin, onBlock }: Props) {
  const { lines, state, hasOlder, refresh, loadOlder, send } = chat;
  const box = useRef<HTMLDivElement>(null);
  /** 신고하거나 차단하려고 고른 채팅 */
  const [chosen, setChosen] = useState<ChatLine | null>(null);
  const place = useRef({ atEnd: true, fromEnd: 0, first: 0 });

  // 맨 아래를 보고 있었으면 따라 내려가고, 앞의 것을 더 불러왔으면 보던 줄에 머문다
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const first = lines[0]?.id ?? 0;
    if (place.current.atEnd) el.scrollTop = el.scrollHeight;
    else if (first !== place.current.first) el.scrollTop = el.scrollHeight - place.current.fromEnd;
    place.current.first = first;
  }, [lines]);

  // 자판이나 안내 글이 나와 칸이 줄어도 마지막 채팅이 가려지지 않게 한다
  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => {
      if (place.current.atEnd) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function scrolled() {
    const { scrollHeight, scrollTop, clientHeight } = box.current!;
    place.current.fromEnd = scrollHeight - scrollTop;
    place.current.atEnd = scrollHeight - scrollTop - clientHeight < NEAR_END;
  }

  async function sendMine(content: string) {
    place.current.atEnd = true;
    await send(content);
  }

  async function blockSender(person: Blocked) {
    await onBlock(person);
    // 누르던 버튼이 채팅과 함께 사라졌으므로 채팅 칸으로 돌아간다
    flushSync(() => setChosen(null));
    box.current?.focus();
  }

  return (
    <>
      <div ref={box} className={styles.log} onScroll={scrolled} tabIndex={0} role="region" aria-label="오늘 채팅">
        {hasOlder && <button type="button" className={styles.more} onClick={loadOlder}>앞의 대화 더 보기</button>}
        {lines.length > 0 && (
          <ol>
            {lines.map((line) => {
              const { id, publicId, name, content, sentAt } = line;
              const mine = publicId === me?.publicId;
              return (
                <li key={id}>
                  <p className={styles.who}>{name}{mine && " (나)"} <time dateTime={sentAt}>{seoulTime.format(new Date(sentAt))}</time></p>
                  <p className={styles.text}>{content}</p>
                  {me !== undefined && !mine && (
                    <button type="button" className={styles.lineMenu} aria-label={`${name}의 채팅 신고 또는 차단`} onClick={() => (me ? setChosen(line) : onLogin())}>⋯</button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {state === "failed" && (
          <p className={styles.logEmpty}>채팅을 불러오지 못했어요. <button type="button" className={styles.more} onClick={refresh}>다시 불러오기</button></p>
        )}
        {state === "ready" && lines.length === 0 && <p className={styles.logEmpty}>아직 대화가 없어요. 첫 말을 건네 보세요.</p>}
      </div>
      <div className={styles.say}>
        {me === null && <button type="button" className={styles.askLogin} onClick={onLogin}>로그인하고 채팅하기</button>}
        {me && !me.name && <NameForm label="이름을 정하면 채팅할 수 있어요" submit="정하기" current={null} onSave={onRename} />}
        {me?.name && <ChatForm input={input} onSend={sendMine} />}
      </div>
      {chosen && <LineDialog line={chosen} onBlock={blockSender} onClose={() => setChosen(null)} />}
    </>
  );
}
