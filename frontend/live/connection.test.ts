import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { connectRoom, type LiveStatus } from "./connection";
import type { ServerMessage } from "./messages";

class FakeSocket {
  static all: FakeSocket[] = [];
  static get last() {
    return FakeSocket.all.at(-1)!;
  }
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  close = vi.fn();
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  receive(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  drop(code = 1006) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const welcome = (resumeKey = "key-1") => ({ type: "welcome", passengerId: "me", resumeKey, serverTime: "2026-12-31T00:00:00Z", passengers: [] });
let statuses: LiveStatus[];
let messages: ServerMessage[];
const board = () => connectRoom({ room: "line2", onMessage: (m) => messages.push(m), onStatus: (s) => statuses.push(s), random: () => 1 });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  sessionStorage.clear();
  FakeSocket.all = [];
  statuses = [];
  messages = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("같은 주소의 /ws 로 연결해 가장 먼저 방 이름을 보낸다", () => {
  board();
  expect(FakeSocket.last.url).toBe(`ws://${location.host}/ws`);

  FakeSocket.last.open();
  FakeSocket.last.receive(welcome());

  expect(FakeSocket.last.sent).toEqual([{ type: "join", room: "line2" }]);
  expect(messages.map(({ type }) => type)).toEqual(["welcome"]);
  expect(statuses).toEqual(["connected"]);
});

test("타기 전에는 보내지 않는다", () => {
  const live = board();
  live.send({ type: "sit", seat: 1 });
  FakeSocket.last.open();
  live.send({ type: "sit", seat: 1 });

  expect(FakeSocket.last.sent).toEqual([{ type: "join", room: "line2" }]);
});

describe("끊겼을 때", () => {
  test("받아 둔 키로 다시 타고, 계속 실패하면 점점 뜸하게 시도한다", () => {
    board();
    FakeSocket.last.open();
    FakeSocket.last.receive(welcome("key-1"));
    FakeSocket.last.drop();
    expect(statuses.at(-1)).toBe("reconnecting");

    const waits: number[] = [];
    for (let i = 0; i < 7; i++) {
      const count = FakeSocket.all.length;
      let waited = 0;
      while (FakeSocket.all.length === count) {
        vi.advanceTimersByTime(100);
        waited += 100;
      }
      waits.push(waited);
      if (i < 6) FakeSocket.last.drop();
    }
    expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 15000, 15000]);

    FakeSocket.last.open();
    expect(FakeSocket.last.sent).toEqual([{ type: "join", room: "line2", resumeKey: "key-1" }]);
    FakeSocket.last.receive(welcome("key-1"));
    expect(statuses.at(-1)).toBe("connected");
  });

  test("새로 고쳐도 같은 탭이면 키를 이어 쓰고, 방이 다르면 쓰지 않는다", () => {
    board();
    FakeSocket.last.open();
    FakeSocket.last.receive(welcome("key-1"));

    board();
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0]).toEqual({ type: "join", room: "line2", resumeKey: "key-1" });

    connectRoom({ room: "line1", onMessage() {}, onStatus() {} });
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0]).toEqual({ type: "join", room: "line1" });
  });

  test("인터넷이 돌아오면 기다리지 않고 바로 시도한다", () => {
    board();
    for (let i = 0; i < 5; i++) {
      FakeSocket.last.drop();
      vi.advanceTimersByTime(8000);
    }
    FakeSocket.last.drop();
    const count = FakeSocket.all.length;

    dispatchEvent(new Event("online"));

    expect(FakeSocket.all).toHaveLength(count + 1);
  });

  test.each([
    [4001, "takenOver"],
    [4002, "signedOut"],
    [4003, "full"],
    [4004, "refused"],
  ])("코드 %i 이면 다시 연결하지 않고 까닭을 알린다", (code, status) => {
    board();
    FakeSocket.last.open();
    FakeSocket.last.receive(welcome());
    FakeSocket.last.drop(code);
    vi.advanceTimersByTime(60_000);

    expect(statuses.at(-1)).toBe(status);
    expect(FakeSocket.all).toHaveLength(1);
    expect(sessionStorage).toHaveLength(0);
  });

  test("조용히 끊긴 연결을 알아채고 새로 연결한다", () => {
    board();
    const first = FakeSocket.last;
    first.open();
    first.receive(welcome());

    vi.advanceTimersByTime(10_000);
    expect(first.sent.at(-1)).toEqual({ type: "ping" });
    first.receive({ type: "pong" });
    vi.advanceTimersByTime(10_000);
    expect(FakeSocket.all).toHaveLength(1);

    vi.advanceTimersByTime(12_000);
    expect(first.close).toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(2);
  });
});

test("내리면 알리고 키를 지우며 다시 연결하지 않는다", () => {
  const live = board();
  FakeSocket.last.open();
  FakeSocket.last.receive(welcome());

  live.leave();
  FakeSocket.last.drop(1000);
  vi.advanceTimersByTime(60_000);

  expect(FakeSocket.last.sent.at(-1)).toEqual({ type: "leave" });
  expect(FakeSocket.all).toHaveLength(1);
  expect(sessionStorage).toHaveLength(0);
});
