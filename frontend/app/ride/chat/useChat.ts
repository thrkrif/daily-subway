import { useCallback, useMemo, useRef, useState } from "react";
import { loadChat, sendChat, type ChatLine, type ChatPage } from "@/api/chat";

/** 오늘 채팅. 불러온 것과 실시간으로 온 것을 `id` 로 합친다(API 5.2) */
export function useChat(room: string) {
  /** 오래된 것부터 */
  const [lines, setLines] = useState<readonly ChatLine[]>([]);
  const [older, setOlder] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  /** 방금 들은 채팅. 스크린리더가 읽는다 */
  const [heard, setHeard] = useState<readonly ChatLine[]>([]);
  /** 불러오는 동안 실시간으로 온 것을 모아 둔다. 여러 번 불렀으면 마지막 것만 쓴다 */
  const loading = useRef<{ arrived: ChatLine[] }>(null);

  /** 처음부터 다시 읽는다. 다시 연결했을 때 빠진 채팅이 채워지고, 하루가 끝났으면 비워진다 */
  const refresh = useCallback(() => {
    const mine = { arrived: [] as ChatLine[] };
    loading.current = mine;
    const settle = (page: ChatPage | null) => {
      if (loading.current !== mine) return;
      loading.current = null;
      setState(page ? "ready" : "failed");
      if (!page) return;
      setLines(merge(page.items, mine.arrived));
      setOlder(page.nextBefore);
    };
    loadChat(room).then(settle, () => settle(null));
  }, [room]);

  const receive = useCallback((line: ChatLine) => {
    loading.current?.arrived.push(line);
    setLines((now) => merge(now, [line]));
  }, []);

  const hear = useCallback((line: ChatLine) => {
    receive(line);
    setHeard((now) => [...now.slice(-4), line]);
  }, [receive]);

  const loadOlder = useCallback(async () => {
    if (older === null) return;
    try {
      const page = await loadChat(room, older);
      setLines((now) => merge(page.items, now));
      setOlder(page.nextBefore);
    } catch {
      // 버튼이 남아 있으므로 다시 누르면 된다
    }
  }, [room, older]);

  /** 거절되면 던진다 */
  const send = useCallback(async (content: string) => receive(await sendChat(room, content)), [room, receive]);

  return useMemo(
    () => ({ lines, state, heard, hasOlder: older !== null, refresh, hear, loadOlder, send }),
    [lines, state, heard, older, refresh, hear, loadOlder, send],
  );
}
export type Chat = ReturnType<typeof useChat>;

function merge(a: readonly ChatLine[], b: readonly ChatLine[]): ChatLine[] {
  const byId = new Map([...a, ...b].map((line) => [line.id, line]));
  return [...byId.values()].sort((one, other) => one.id - other.id);
}
