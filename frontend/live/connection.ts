import { readMessage, type ClientMessage, type ServerMessage } from "./messages";

/** `connected` 와 `reconnecting` 을 뺀 나머지는 끝난 것이다. 다시 연결하지 않는다(API 5.3) */
export type LiveStatus = "connected" | "reconnecting" | "takenOver" | "signedOut" | "full" | "refused";

export type LiveConnection = {
  /** 타고 있을 때만 보낸다. 끊긴 동안의 것은 버린다 */
  send(message: ClientMessage): void;
  /** 내린다. 다시 연결하지 않는다 */
  leave(): void;
};

export type LiveOptions = {
  room: string;
  onMessage(message: ServerMessage): void;
  onStatus(status: LiveStatus): void;
  random?: () => number;
};

const FIRST_WAIT = 500;
const LONGEST_WAIT = 15_000;
/** 이만큼마다 연결이 살아 있는지 묻고, 다음에 물을 때까지 아무 소식이 없으면 끊긴 것으로 본다 */
const PING_EVERY = 10_000;
const STORAGE_NAME = "subway.resume";
const ENDED: Record<number, LiveStatus> = { 4001: "takenOver", 4002: "signedOut", 4003: "full", 4004: "refused" };

/** 방에 연결하고, 끊기면 스스로 다시 연결한다(ARCHITECTURE 9장) */
export function connectRoom({ room, onMessage, onStatus, random = Math.random }: LiveOptions): LiveConnection {
  let socket: WebSocket | null = null;
  let aboard = false;
  let over = false;
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let waitingForAnswer = false;

  const write = (message: ClientMessage) => socket?.send(JSON.stringify(message));

  function connect() {
    clearTimeout(retryTimer);
    const current = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
    socket = current;
    current.onopen = () => {
      const resumeKey = loadResumeKey(room);
      write({ type: "join", room, ...(resumeKey && { resumeKey }) });
    };
    current.onmessage = ({ data }) => {
      waitingForAnswer = false;
      const message = readMessage(String(data));
      if (!message) return;
      if (message.type === "welcome") {
        aboard = true;
        failures = 0;
        saveResumeKey(room, message.resumeKey);
        onStatus("connected");
      }
      onMessage(message);
    };
    current.onclose = ({ code }) => lost(code);
  }

  function lost(code: number) {
    detach();
    if (code in ENDED) {
      stop();
      onStatus(ENDED[code]);
      return;
    }
    onStatus("reconnecting");
    // 서버를 다시 띄웠을 때 한꺼번에 몰리지 않게 조금씩 다르게 기다린다
    const wait = Math.min(LONGEST_WAIT, FIRST_WAIT * 2 ** failures++);
    retryTimer = setTimeout(connect, wait * (0.5 + random() / 2));
  }

  /** 지금 소켓에서 오는 소식을 더 듣지 않는다 */
  function detach() {
    if (socket) socket.onopen = socket.onmessage = socket.onclose = null;
    socket = null;
    aboard = false;
    waitingForAnswer = false;
  }

  function checkAlive() {
    if (!aboard) return;
    if (waitingForAnswer) {
      socket?.close();
      lost(1006);
      return;
    }
    waitingForAnswer = true;
    write({ type: "ping" });
  }

  function retryNow() {
    if (!socket) connect();
  }

  function stop() {
    over = true;
    clearTimeout(retryTimer);
    clearInterval(pingTimer);
    removeEventListener("online", retryNow);
    forgetResumeKey();
  }

  const pingTimer = setInterval(checkAlive, PING_EVERY);
  addEventListener("online", retryNow);
  connect();

  return {
    send(message) {
      if (aboard) write(message);
    },
    leave() {
      if (over) return;
      stop();
      const current = socket;
      if (aboard) write({ type: "leave" });
      detach();
      // 보내던 것이 나간 뒤에 닫힌다
      current?.close();
    },
  };
}

/** 키는 탭에 둔다. 새로 고쳐도 같은 승객으로 이어지고, 탭을 닫으면 사라진다(ARCHITECTURE 4.1) */
function loadResumeKey(room: string): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_NAME) ?? "null");
    return saved?.room === room ? saved.resumeKey : null;
  } catch {
    return null;
  }
}

function saveResumeKey(room: string, resumeKey: string) {
  try {
    sessionStorage.setItem(STORAGE_NAME, JSON.stringify({ room, resumeKey }));
  } catch {}
}

function forgetResumeKey() {
  try {
    sessionStorage.removeItem(STORAGE_NAME);
  } catch {}
}
