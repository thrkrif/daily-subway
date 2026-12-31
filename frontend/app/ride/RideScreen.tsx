"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { ChatLine } from "@/api/chat";
import type { Blocked } from "@/api/moderation";
import { createCabin, type Cabin } from "@/car/cabin";
import { canDraw3d, createCarEngine, type CarEngine, type Measure, type Quality } from "@/car/engine";
import { DEFAULT_CHOICE, type OutsideChoice } from "@/car/outside/choice";
import { createServerClock } from "@/car/serverClock";
import { line2 } from "@/lines/lines";
import { LoginDialog } from "../_member/LoginDialog";
import { rememberRoom } from "../_member/returning";
import { useMe } from "../_member/useMe";
import { Arriving } from "./Arriving";
import { BlockList } from "./BlockList";
import { ChatPane } from "./chat/ChatPane";
import { useBubbles } from "./chat/useBubbles";
import { useChat } from "./chat/useChat";
import { Choice } from "./Choice";
import { Dock } from "./Dock";
import { MenuButton } from "./MenuButton";
import { Minimap } from "./Minimap";
import { MyName } from "./MyName";
import { OutsideChoices } from "./OutsideChoices";
import { Overheads } from "./Overheads";
import { Panel, type PanelTab } from "./Panel";
import styles from "./ride.module.css";
import { RideEnded } from "./RideEnded";
import { RideHeader } from "./RideHeader";
import { loadNpcCount, loadQuality, loadScenery, loadWeather, NPC_COUNTS, saveNpcCount, saveQuality, saveScenery, saveWeather } from "./settings";
import { SoundMenu } from "./SoundMenu";
import { StationGuide } from "./StationGuide";
import { useBlocks } from "./useBlocks";
import { useNotice } from "./useNotice";
import { useRoom } from "./useRoom";
import { useSound } from "./useSound";

const QUALITIES: { value: Quality; label: string }[] = [
  { value: "high", label: "높음" },
  { value: "light", label: "가볍게" },
];
const NPC_OPTIONS = NPC_COUNTS.map((value) => ({ value, label: `${value}명` }));
const VIEWS: { value: "cutaway" | "follow"; label: string }[] = [
  { value: "cutaway", label: "비스듬히" },
  { value: "follow", label: "등 뒤" },
];
const MINIMAP: { value: "on" | "off"; label: string }[] = [
  { value: "on", label: "보기" },
  { value: "off", label: "숨기기" },
];
/** 방 이름은 노선의 키다(API 5장). 첫 버전은 2호선 하나다 */
const ROOM = "line2";
const NOTICE_MS = 2200;
const FAREWELL_MS = 1300;

/** 주소에 `crowd=100` 을 붙이면 그 수만큼 채우고 화면 속도를 보여 준다. PRD 8장의 화면 속도를 잴 때 쓴다. */
function crowdToMeasure(): number | null {
  const crowd = Number(new URLSearchParams(location.search).get("crowd"));
  return Number.isInteger(crowd) && crowd > 0 ? Math.min(crowd, 200) : null;
}

/** 지하철 안(SCR-02) */
export function RideScreen() {
  const [supported] = useState(canDraw3d);
  return supported ? <Ride /> : <Unsupported />;
}

function Unsupported() {
  return (
    <main className={styles.notice}>
      <h1>이 브라우저에서는 지하철을 그릴 수 없어요</h1>
      <p>최신 Chrome이나 Safari에서 열어 주세요. 그래도 안 되면 브라우저 설정에서 하드웨어 가속을 켜 주세요.</p>
      <Link href="/">첫 화면으로</Link>
    </main>
  );
}

function Ride() {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const cabin = useRef<Cabin>(null);
  const engine = useRef<CarEngine>(null);
  const [clock] = useState(createServerClock);
  const [crowd] = useState(crowdToMeasure);
  const [ready, setReady] = useState(false);
  const [measure, setMeasure] = useState<Measure | null>(null);

  const [view, setView] = useState<"cutaway" | "follow">("cutaway");
  /** 창밖 구경. 마치면 보던 시점으로 돌아간다 */
  const [atWindow, setAtWindow] = useState(false);
  const [quality, setQuality] = useState(loadQuality);
  const [outside, setOutside] = useState<OutsideChoice>(() => ({ ...DEFAULT_CHOICE, scenery: loadScenery(), weather: loadWeather() }));
  const { sound, choice: soundChoice, recording, choose: chooseSound, toggle: toggleSound } = useSound();
  const [npcCount, setNpcCount] = useState(loadNpcCount);
  const [minimapOpen, setMinimapOpen] = useState(true);
  // 휴대폰에서는 객차가 먼저 보이게 패널을 닫고 시작한다
  const [panelOpen, setPanelOpen] = useState(() => !matchMedia("(max-width: 40rem)").matches);
  const [tab, setTab] = useState<PanelTab>("chat");

  /** 처음에는 null. 앉거나 일어선 뒤에만 스크린리더에 알린다 */
  const [sitting, setSitting] = useState<boolean | null>(null);
  const [carNumber, setCarNumber] = useState(1);
  const [leaving, setLeaving] = useState(false);
  const { me, rename } = useMe();
  const [loginOpen, setLoginOpen] = useState(false);
  const [carNotice, showCarNotice] = useNotice(NOTICE_MS, "1호차");
  const [greeting] = useNotice(NOTICE_MS, "오늘도 좋은 하루 보내세요");
  const [toast, showToast] = useNotice(2000);

  useEffect(() => {
    if (!canvas.current) return;
    const newCabin = createCabin({
      npcCount: 0,
      onSeatChange: (seat) => setSitting(seat !== null),
      onSeatTaken: () => showToast("다른 승객이 먼저 앉았어요"),
      onCarChange: (number) => {
        setCarNumber(number);
        showCarNotice(`${number}호차`);
      },
    });
    const newEngine = createCarEngine({
      canvas: canvas.current, line: line2, cabin: newCabin, clock, onReady: () => setReady(true), onMeasure: crowd ? setMeasure : undefined,
      onRide: (speed, onBridge, dt) => sound.current?.ride(speed, onBridge, dt),
    });
    cabin.current = newCabin;
    engine.current = newEngine;
    return () => newEngine.dispose();
  }, [clock, crowd, showCarNotice, showToast, sound]);

  const blocks = useBlocks(me);
  const allChat = useChat(ROOM);
  const { refresh, hear } = allChat;
  const chat = useMemo(() => {
    const shown = (lines: readonly ChatLine[]) => lines.filter(({ publicId }) => !blocks.ids.has(publicId));
    return { ...allChat, lines: shown(allChat.lines), heard: shown(allChat.heard) };
  }, [allChat, blocks.ids]);
  const { bubbles, say } = useBubbles();
  const chatInput = useRef<HTMLInputElement>(null);
  const onChat = useCallback((line: ChatLine, passengerId: string | null) => {
    hear(line);
    if (passengerId) say(passengerId, line.content);
  }, [hear, say]);

  // 객차를 만든 뒤에 타야 하므로 위의 효과보다 아래에 둔다
  const { status, myId, myName, people: everyone, leave } = useRoom({
    room: ROOM, alone: crowd !== null, cabin, clock, watching: atWindow, onAboard: refresh, onChat, onChatCleared: refresh,
  });

  const people = useMemo(() => everyone.filter(({ publicId }) => !blocks.ids.has(publicId)), [everyone, blocks.ids]);
  const hidden = everyone.filter(({ publicId }) => blocks.ids.has(publicId)).map(({ id }) => id).join();
  useEffect(() => cabin.current?.hideRiders(new Set(hidden.split(","))), [hidden]);

  useEffect(() => cabin.current?.setNpcCount(crowd ?? npcCount), [crowd, npcCount]);
  useEffect(() => engine.current?.setView(atWindow ? "window" : view), [view, atWindow]);
  useEffect(() => engine.current?.setQuality(quality), [quality]);
  useEffect(() => engine.current?.setOutside(outside), [outside]);

  useEffect(() => {
    if (status === "signedOut" || status === "refused") router.push("/");
  }, [status, router]);

  useEffect(() => {
    if (!leaving) return;
    sound.current?.fadeOut(FAREWELL_MS / 1000);
    const timer = setTimeout(() => router.push("/"), FAREWELL_MS);
    return () => clearTimeout(timer);
  }, [leaving, router, sound]);

  useEffect(() => {
    const shortcuts: Record<string, () => void> = {
      KeyM: () => setMinimapOpen((open) => !open),
      KeyC: toggleChat,
      KeyB: () => setAtWindow((now) => !now),
      // 창밖을 보는 동안에는 바뀐 시점이 보이지 않는다
      KeyV: () => !atWindow && setView((now) => (now === "follow" ? "cutaway" : "follow")),
      KeyN: toggleSound,
      Escape: () => setAtWindow(false),
    };
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
      const run = shortcuts[e.code];
      if (!run) return;
      // 채팅 입력칸으로 옮겨 가면 누른 글자가 그 칸에 들어간다
      e.preventDefault();
      run();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  });

  function getOff(e: MouseEvent) {
    // 새 탭으로 여는 것은 내리는 것이 아니다
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    leave();
    setLeaving(true);
  }

  async function saveMyName(name: string) {
    await rename(name);
    showToast("이름을 바꿨어요");
  }

  async function blockPerson(person: Blocked) {
    await blocks.add(person);
    showToast(`${person.name}님을 차단했어요`);
  }

  async function unblockPerson(person: Blocked) {
    try {
      await blocks.remove(person);
      showToast(`${person.name}님의 차단을 풀었어요`);
      // 누른 버튼이 사라지므로 초점을 탭으로 옮긴다
      document.getElementById("tab-people")?.focus();
    } catch {
      showToast("차단을 풀지 못했어요. 잠시 뒤에 다시 해 주세요");
    }
  }

  const askLogin = () => setLoginOpen(true);

  /** 로그인하러 다른 사이트로 떠난다. 다녀오면 이 방으로 돌아온다(API 2장) */
  function startLogin() {
    rememberRoom(ROOM);
    leave();
    // 뒤로 가기로 돌아오면 내린 채로 멈춘 화면이 되살아난다. 다시 탄다
    addEventListener("pageshow", () => location.reload(), { once: true });
  }

  async function copyInvite() {
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set("line", ROOM);
    try {
      await navigator.clipboard.writeText(link.href);
      showToast("초대 링크를 복사했어요");
    } catch {
      showToast("복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요");
    }
  }

  function toggleSeat() {
    cabin.current?.toggleSeat();
    // 이어서 방향키와 Space 를 쓸 수 있게 객차로 돌아간다
    canvas.current?.focus({ preventScroll: true });
  }

  function lookOutside() {
    setAtWindow(!atWindow);
    // 이어서 Esc 로 그만 볼 수 있게 객차로 돌아간다
    canvas.current?.focus({ preventScroll: true });
  }

  function toggleChat() {
    flushSync(() => {
      setTab("chat");
      setPanelOpen(!panelOpen);
    });
    // 휴대폰에서는 자판이 화면을 가리므로 입력칸을 누를 때까지 기다린다
    if (matchMedia("(pointer: fine)").matches) chatInput.current?.focus();
  }

  /** 채팅을 쓰다가 Esc 를 누르면 객차로 돌아가 다시 걷는다 */
  function leaveChat(e: ReactKeyboardEvent) {
    if (e.code === "Escape" && e.target === chatInput.current) canvas.current?.focus({ preventScroll: true });
  }

  const settings = (
    <MenuButton icon="settings" label="설정" classNames={{ root: styles.settings, button: styles.button, menu: styles.settingsMenu }}>
      <Choice legend="시점" options={VIEWS} value={view} onChange={(next) => setView(next)} />
      <Choice legend="미니맵" options={MINIMAP} value={minimapOpen ? "on" : "off"} onChange={(next) => setMinimapOpen(next === "on")} />
      <OutsideChoices
        value={outside}
        onChange={(next) => {
          setOutside(next);
          // 행사와 시간대는 기억하지 않는다(PRD FR-0505)
          saveScenery(next.scenery);
          saveWeather(next.weather);
        }}
      />
      <Choice
        legend="배경 승객"
        options={NPC_OPTIONS}
        value={crowd ? null : npcCount}
        onChange={(count) => {
          setNpcCount(count);
          saveNpcCount(count);
        }}
      />
      <Choice
        legend="화질"
        options={QUALITIES}
        value={quality}
        onChange={(next) => {
          setQuality(next);
          saveQuality(next);
        }}
      />
    </MenuButton>
  );

  return (
    <div className={styles.app} data-panel={panelOpen || undefined} onKeyDown={leaveChat}>
      <RideHeader lineName={line2.name} settings={settings} onInvite={copyInvite} onGetOff={getOff} />

      <main className={styles.stage}>
        <canvas
          ref={canvas}
          className={styles.view}
          tabIndex={0}
          role="application"
          aria-label="2호선 객차 두 칸"
          aria-describedby="hint"
        />
        <p id="hint" className={styles.hint}>{atWindow ? "화면을 끌어 둘러보고, Esc로 돌아가요." : "방향키로 걷고, Space로 앉아요."}</p>
        <p role="status" className="visually-hidden">{atWindow ? "창밖을 보고 있어요." : ""}</p>
        <p role="status" className="visually-hidden">{sitting === null ? "" : sitting ? "자리에 앉았어요." : "자리에서 일어났어요."}</p>
        <Overheads {...{ engine, myId, people, bubbles }} />
        <StationGuide clock={clock} />
        <div className={styles.notices}>
          <p role="status" className={styles.offline}>{status === "reconnecting" && !leaving ? "연결이 끊겨 다시 연결하고 있어요" : ""}</p>
          <p role="status" className={styles.carNotice} data-on={carNotice.on || undefined}>{carNotice.text}</p>
          <p className={styles.greeting} data-on={greeting.on || undefined}>{greeting.text}</p>
        </div>
        {minimapOpen && <Minimap cabin={cabin} />}
        {measure && (
          <p className={styles.measure}>
            <b>{Math.round(measure.fps)} fps</b> 승객 {crowd}명 · 삼각형 {(measure.triangles / 10_000).toFixed(1)}만 개 · 그리기 {measure.calls}회
          </p>
        )}
        <Dock
          onGetOff={getOff}
          tools={[
            // 창밖을 보는 동안에는 내 모습이 보이지 않아 앉거나 일어서지 않는다
            ...(atWindow ? [] : [{ icon: "seat" as const, label: sitting ? "일어서기" : "앉기", shortcut: "Space", onClick: toggleSeat }]),
            { icon: "window", label: atWindow ? "그만 보기" : "창밖", shortcut: atWindow ? "Escape" : "B", onClick: lookOutside },
            { icon: "chat", label: "채팅", pressed: panelOpen, shortcut: "C", onClick: toggleChat },
          ]}
        >
          <SoundMenu choice={soundChoice} recording={recording} onChange={chooseSound} />
        </Dock>
      </main>

      {panelOpen && (
        <Panel
          {...{ tab, carNumber, myName, people }}
          onTabChange={setTab}
          onInvite={copyInvite}
          me={<MyName me={me} onRename={saveMyName} onLogin={askLogin} />}
          blocked={<BlockList items={blocks.items} failed={blocks.failed} onRetry={blocks.load} onUnblock={unblockPerson} />}
          chat={<ChatPane chat={chat} me={me} input={chatInput} onRename={saveMyName} onLogin={askLogin} onBlock={blockPerson} />}
        />
      )}
      <ol role="log" aria-label="새 채팅" className="visually-hidden">
        {chat.heard.map(({ id, publicId, name, content }) => publicId !== me?.publicId && <li key={id}>{name}: {content}</li>)}
      </ol>
      {loginOpen && <LoginDialog onStart={startLogin} onClose={() => setLoginOpen(false)} />}
      <p role="status" className={styles.toast} data-on={toast.on || undefined}>{toast.text}</p>
      {(status === "takenOver" || status === "full") && <RideEnded reason={status} onHome={() => router.push("/")} />}
      {!ready && <Arriving />}
      {leaving && <div role="alert" className={styles.farewell}><p>근심, 걱정은<br />지하철에 두고 내리세요</p></div>}
    </div>
  );
}
