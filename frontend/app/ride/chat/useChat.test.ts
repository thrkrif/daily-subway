import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { ChatLine, ChatPage } from "@/api/chat";
import { useChat } from "./useChat";

const api = vi.hoisted(() => ({ loadChat: vi.fn(), sendChat: vi.fn() }));
vi.mock("@/api/chat", () => api);

const line = (id: number): ChatLine => ({ id, publicId: "p", name: "너구리", content: `말 ${id}`, sentAt: "2026-12-31T00:00:00Z" });
/** 서버는 최근 것부터 준다 */
const page = (ids: number[], nextBefore: number | null = null): ChatPage => ({ items: ids.map(line), nextBefore });
const open = () => renderHook(() => useChat("line2")).result;
type Hook = ReturnType<typeof open>;
const ids = (chat: Hook) => chat.current.lines.map(({ id }) => id);
const refresh = (chat: Hook) => act(async () => chat.current.refresh());

beforeEach(() => vi.resetAllMocks());

test("불러오는 사이에 온 채팅과 겹치지 않게 합친다", async () => {
  const chat = open();
  let answer: (page: ChatPage) => void = () => {};
  api.loadChat.mockReturnValue(new Promise<ChatPage>((resolve) => (answer = resolve)));
  act(() => chat.current.refresh());
  act(() => chat.current.hear(line(3)));
  act(() => chat.current.hear(line(4)));

  await act(async () => answer(page([3, 2, 1])));

  expect(ids(chat)).toEqual([1, 2, 3, 4]);
  expect(chat.current.heard.map(({ id }) => id)).toEqual([3, 4]);
});

test("다시 연결하면 빠진 채팅이 채워지고, 하루가 끝나 지워진 것은 사라진다", async () => {
  const chat = open();
  api.loadChat.mockResolvedValueOnce(page([2, 1]));
  await refresh(chat);
  api.loadChat.mockResolvedValueOnce(page([5, 4, 3, 2, 1]));
  await refresh(chat);
  expect(ids(chat)).toEqual([1, 2, 3, 4, 5]);

  api.loadChat.mockResolvedValueOnce(page([]));
  await refresh(chat);
  expect(ids(chat)).toEqual([]);
});

test("앞의 대화를 더 불러온다", async () => {
  const chat = open();
  api.loadChat.mockResolvedValueOnce(page([4, 3], 3));
  await refresh(chat);
  api.loadChat.mockResolvedValueOnce(page([2, 1]));

  await act(() => chat.current.loadOlder());

  expect(api.loadChat).toHaveBeenLastCalledWith("line2", 3);
  expect(ids(chat)).toEqual([1, 2, 3, 4]);
  expect(chat.current.hasOlder).toBe(false);
});

test("불러오지 못하면 알리고, 다시 부르면 된다", async () => {
  const chat = open();
  api.loadChat.mockRejectedValueOnce(new Error("끊김")).mockResolvedValueOnce(page([1]));
  await refresh(chat);
  expect(chat.current.state).toBe("failed");

  act(() => chat.current.refresh());

  await waitFor(() => expect(chat.current.state).toBe("ready"));
});

test("보낸 채팅은 답으로 온 것과 실시간으로 온 것이 한 번만 보인다", async () => {
  const chat = open();
  api.sendChat.mockResolvedValue(line(1));

  await act(() => chat.current.send("말 1"));
  act(() => chat.current.hear(line(1)));

  expect(ids(chat)).toEqual([1]);
});
