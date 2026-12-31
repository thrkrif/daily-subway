import { act, cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/api/request";
import type { EngineOptions } from "@/car/engine";
import type { LiveOptions, LiveStatus } from "@/live/connection";
import type { ServerMessage } from "@/live/messages";
import { RideScreen } from "./RideScreen";

const push = vi.hoisted(() => vi.fn());
const car = vi.hoisted(() => ({ supported: true, options: null as unknown, setView: vi.fn(), setQuality: vi.fn(), setOutside: vi.fn(), above: () => null, dispose: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const sound = vi.hoisted(() => ({ play: vi.fn(), ride: vi.fn(), fadeOut: vi.fn(), dispose: vi.fn() }));
vi.mock("./sound/sound", async (original) => ({ ...(await original<typeof import("./sound/sound")>()), createSound: () => sound }));
const member = vi.hoisted(() => ({ loadMe: vi.fn(), saveName: vi.fn(), logout: vi.fn() }));
vi.mock("@/api/me", () => member);
const chat = vi.hoisted(() => ({ loadChat: vi.fn(), sendChat: vi.fn() }));
vi.mock("@/api/chat", () => chat);
const moderation = vi.hoisted(() => ({ reportChat: vi.fn(), loadBlocks: vi.fn(), block: vi.fn(), unblock: vi.fn() }));
vi.mock("@/api/moderation", () => moderation);
const live = vi.hoisted(() => ({ options: null as unknown, send: vi.fn(), leave: vi.fn() }));
vi.mock("@/live/connection", () => ({
  connectRoom: (options: unknown) => {
    live.options = options;
    return live;
  },
}));
vi.mock("@/car/engine", () => ({
  canDraw3d: () => car.supported,
  createCarEngine: (options: unknown) => {
    car.options = options;
    return car;
  },
}));

const cabin = () => (car.options as EngineOptions).cabin;
const tool = (name: string) => within(screen.getByRole("navigation", { name: "도구" })).getByRole("button", { name });
const click = (element: HTMLElement) => fireEvent.click(element);
const ride = (seconds: number) =>
  act(() => {
    for (let i = 0; i < seconds * 30; i++) cabin().update(1 / 30);
  });
/** 휴대폰 너비로 여는지 */
const openOn = (phone: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: phone });
  render(<RideScreen />);
};
const showPeople = () => click(screen.getByRole("tab", { name: /참여자/ }));
/** 설정에서 고른다 */
const setUp = (group: string, name: string) => {
  click(screen.getByRole("button", { name: "설정" }));
  click(within(screen.getByRole("group", { name: group })).getByRole("radio", { name }));
  click(screen.getByRole("button", { name: "설정" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  car.supported = true;
  live.options = null;
  sessionStorage.clear();
  member.loadMe.mockReturnValue(new Promise(() => {}));
  chat.loadChat.mockReset().mockResolvedValue({ items: [], nextBefore: null });
  chat.sendChat.mockReset();
  moderation.loadBlocks.mockReset().mockResolvedValue([]);
  moderation.reportChat.mockReset();
  moderation.block.mockReset();
  moderation.unblock.mockReset();
});

test("3D 를 쓸 수 없는 브라우저에는 안내를 보여 준다", () => {
  car.supported = false;
  openOn(false);

  expect(screen.getByRole("heading").textContent).toBe("이 브라우저에서는 지하철을 그릴 수 없어요");
  expect(screen.getByRole("link", { name: "첫 화면으로" }).getAttribute("href")).toBe("/");
});

test("객차를 다 그릴 때까지 들어오는 중이라고 알린다", () => {
  render(<RideScreen />);
  expect(screen.getByText("지하철이 들어오는 중이에요")).toBeTruthy();

  act(() => (car.options as EngineOptions).onReady?.());

  expect(screen.queryByText("지하철이 들어오는 중이에요")).toBeNull();
});

describe("패널", () => {
  test("넓은 화면에서는 열린 채로, 휴대폰에서는 닫힌 채로 시작한다", () => {
    openOn(false);
    expect(screen.getByRole("complementary")).toBeTruthy();
    expect(tool("채팅").getAttribute("aria-pressed")).toBe("true");

    cleanup();
    openOn(true);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(tool("채팅").getAttribute("aria-pressed")).toBe("false");
  });

  test("참여자에는 NPC 를 세지 않고 나와 내가 있는 칸만 보인다", () => {
    openOn(false);
    showPeople();

    expect(screen.getByRole("tab", { name: "참여자 1" }).getAttribute("aria-selected")).toBe("true");
    expect(within(screen.getByRole("tabpanel")).getByRole("listitem").textContent).toBe("나1호차");

    act(() => cabin().tap({ seat: { x: 8, z: 0 }, floor: { x: 8, z: 0 } }));
    ride(12);
    expect(within(screen.getByRole("tabpanel")).getByRole("listitem").textContent).toBe("나2호차");
  });

  test("채팅 버튼은 채팅을 열고, 다시 누르면 패널을 닫는다", () => {
    openOn(true);

    click(tool("채팅"));
    expect(screen.getByRole("tab", { name: "채팅" }).getAttribute("aria-selected")).toBe("true");
    expect(tool("채팅").getAttribute("aria-pressed")).toBe("true");
    // 참여자를 보다가 눌러도 닫는다
    showPeople();
    click(tool("채팅"));

    expect(screen.queryByRole("complementary")).toBeNull();
  });

  test("단축키로 열어도 누른 글자가 입력칸에 들어가지 않는다", () => {
    openOn(true);

    const typed = fireEvent.keyDown(document.body, { code: "KeyC", key: "c" });

    expect(screen.getByRole("complementary")).toBeTruthy();
    expect(typed).toBe(false);
  });

  test("화살표로 탭을 옮긴다", () => {
    openOn(false);

    fireEvent.keyDown(screen.getByRole("tab", { name: "채팅" }), { key: "ArrowRight" });

    const people = screen.getByRole("tab", { name: /참여자/ });
    expect(people.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(people);
  });
});

test("도구 막대에는 자주 쓰는 다섯 가지만 둔다", () => {
  openOn(true);
  const labels = () => [...screen.getByRole("navigation", { name: "도구" }).children].map(({ textContent }) => textContent);
  expect(labels()).toEqual(["앉기", "창밖", "채팅", "소리", "내리기"]);

  click(tool("창밖"));
  expect(labels()).toEqual(["그만 보기", "채팅", "소리", "내리기"]);
});

test("미니맵을 단축키와 설정으로 열고 닫는다", () => {
  openOn(false);
  expect(screen.getByTestId("minimap")).toBeTruthy();

  fireEvent.keyDown(document.body, { code: "KeyM" });
  expect(screen.queryByTestId("minimap")).toBeNull();

  setUp("미니맵", "보기");
  expect(screen.getByTestId("minimap")).toBeTruthy();
});

test("앉으면 버튼이 일어서기로 바뀌고 스크린리더에 알린다", () => {
  openOn(false);

  click(tool("앉기"));
  ride(6);

  expect(tool("일어서기")).toBeTruthy();
  expect(screen.getByText("자리에 앉았어요.")).toBeTruthy();
});

test("설정에서 고른 배경 승객 수가 바로 바뀌고 기기에 남는다", () => {
  openOn(false);
  expect(cabin().figures).toHaveLength(11);

  click(screen.getByRole("button", { name: "설정" }));
  click(screen.getByRole("radio", { name: "20명" }));

  expect(cabin().figures).toHaveLength(21);
  expect(localStorage.getItem("subway.npcCount")).toBe("20");
  fireEvent.keyDown(screen.getByRole("radio", { name: "20명" }), { key: "Escape" });
  expect(screen.queryByRole("radio", { name: "20명" })).toBeNull();
});

describe("천장 LED", () => {
  test("노선을 접으면 다음에 탈 때도 접혀 있다", () => {
    openOn(false);
    expect(screen.getByRole("list", { name: "앞뒤 역" }).children).toHaveLength(5);

    click(screen.getByRole("button", { name: /노선 접기/ }));
    expect(screen.queryByRole("list", { name: "앞뒤 역" })).toBeNull();

    cleanup();
    openOn(false);
    expect(screen.getByRole("button", { name: /노선 펼치기/ }).getAttribute("aria-expanded")).toBe("false");
  });
});

describe("소리", () => {
  const press = (code: string) => fireEvent.keyDown(document.body, { code });

  test("꺼진 채로 시작하고, 고른 것이 기기에 남는다", () => {
    openOn(false);
    expect(sound.play).toHaveBeenLastCalledWith({ music: "none", train: false });

    click(tool("소리"));
    click(screen.getByRole("radio", { name: "잔잔한 피아노" }));
    click(screen.getByRole("checkbox", { name: "지하철 소리" }));
    cleanup();
    openOn(false);

    expect(sound.play).toHaveBeenLastCalledWith({ music: "piano", train: true });
    expect(tool("소리").getAttribute("aria-pressed")).toBe("true");
  });

  test("단축키로 끄고, 다시 켜면 듣던 소리로 돌아온다", () => {
    openOn(false);
    press("KeyN");
    expect(sound.play).toHaveBeenLastCalledWith({ music: "none", train: true });

    click(tool("소리"));
    click(screen.getByRole("radio", { name: "피아노 연주곡" }));
    press("KeyN");
    expect(sound.play).toHaveBeenLastCalledWith({ music: "none", train: false });
    press("KeyN");
    expect(sound.play).toHaveBeenLastCalledWith({ music: "recordings", train: true });
  });

  test("내리면 소리가 잦아든다", () => {
    openOn(true);
    click(screen.getAllByRole("link", { name: "내리기" })[0]);

    expect(sound.fadeOut).toHaveBeenCalled();
  });
});

describe("창밖 구경", () => {
  const press = (code: string, target: Element = document.body) => fireEvent.keyDown(target, { code, key: code });

  test("창문 앞으로 갔다가 보던 시점으로 돌아온다", () => {
    openOn(true);
    setUp("시점", "등 뒤");
    expect(car.setView).toHaveBeenLastCalledWith("follow");

    click(tool("창밖"));
    expect(car.setView).toHaveBeenLastCalledWith("window");
    expect(screen.queryByRole("button", { name: "앉기" })).toBeNull();

    click(tool("그만 보기"));
    expect(car.setView).toHaveBeenLastCalledWith("follow");
  });

  test("키보드로 들어가고 나온다", () => {
    openOn(false);

    press("KeyB");
    press("KeyV");
    expect(car.setView).toHaveBeenLastCalledWith("window");
    press("Escape");
    expect(car.setView).toHaveBeenLastCalledWith("cutaway");
  });

  test("설정을 Esc 로 닫아도 창밖 구경은 이어진다", () => {
    openOn(false);
    click(tool("창밖"));
    click(screen.getByRole("button", { name: "설정" }));

    press("Escape", screen.getByRole("radio", { name: "낮" }));

    expect(screen.queryByRole("radio", { name: "낮" })).toBeNull();
    expect(car.setView).toHaveBeenLastCalledWith("window");
  });
});

describe("창밖", () => {
  const pick = (name: string) => click(screen.getByRole("radio", { name }));

  test("풍경과 날씨는 기기에 남고, 시간대와 행사는 남지 않는다", () => {
    openOn(false);
    expect(car.setOutside).toHaveBeenLastCalledWith({ scenery: "live", event: "none", timeOfDay: "auto", weather: "clear" });

    click(screen.getByRole("button", { name: "설정" }));
    pick("잠실 한강");
    pick("비");
    pick("밤");
    pick("드론쇼");
    expect(car.setOutside).toHaveBeenLastCalledWith({ scenery: "jamsil", event: "drones", timeOfDay: "night", weather: "rain" });

    cleanup();
    openOn(false);
    expect(car.setOutside).toHaveBeenLastCalledWith({ scenery: "jamsil", event: "none", timeOfDay: "auto", weather: "rain" });
  });

  test("행사를 고르면 풍경과 시간대도 화면에서 함께 바뀐다", () => {
    vi.setSystemTime(new Date("2026-12-31T12:00:00+09:00"));
    openOn(false);
    click(screen.getByRole("button", { name: "설정" }));

    pick("불꽃놀이");

    expect(screen.getByRole<HTMLInputElement>("radio", { name: "당산 한강" }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "밤" }).checked).toBe(true);
    vi.useRealTimers();
  });
});

test("초대 링크에는 방만 담는다", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  history.replaceState(null, "", "/ride?line=line2&crowd=3&tab=chat");
  openOn(false);

  click(screen.getAllByRole("button", { name: "초대 링크 복사" })[0]);

  expect(writeText).toHaveBeenCalledWith(`${location.origin}/ride?line=line2`);
  expect(await screen.findByText("초대 링크를 복사했어요")).toBeTruthy();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

test("내리면 인사를 보여 준 뒤 첫 화면으로 간다", () => {
  vi.useFakeTimers();
  openOn(false);

  click(screen.getAllByRole("link", { name: "내리기" })[0]);
  expect(screen.getByText(/근심, 걱정은/)).toBeTruthy();
  expect(push).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(2000));

  expect(push).toHaveBeenCalledWith("/");
  vi.useRealTimers();
});

describe("함께 타기", () => {
  const passenger = (passengerId: string, x = 13) => ({ passengerId, publicId: null, name: `승객 ${passengerId}`, x, y: 9, angle: 0, seat: null, watching: false });
  const receive = (message: ServerMessage) => act(() => (live.options as LiveOptions).onMessage(message));
  const status = (now: LiveStatus) => act(() => (live.options as LiveOptions).onStatus(now));
  const welcome = (...others: string[]) =>
    receive({ type: "welcome", passengerId: "me", resumeKey: "r", serverTime: "2026-12-31T00:00:00Z", passengers: [passenger("me"), ...others.map((id) => passenger(id))] });
  const rows = () => {
    showPeople();
    return within(screen.getByRole("tabpanel")).getAllByRole("listitem").map(({ textContent }) => textContent);
  };
  const ids = () => cabin().figures.map(({ id }) => id).filter((id) => !id.startsWith("npc"));

  test("타고 내리는 승객이 객차와 목록에 바로 보이고, NPC 는 세지 않는다", () => {
    openOn(false);
    welcome("1111");
    expect((live.options as LiveOptions).room).toBe("line2");
    expect(rows()).toEqual(["승객 me (나)1호차", "승객 11111호차"]);
    expect(screen.queryByText("아직 혼자 있어요")).toBeNull();

    receive({ type: "joined", passenger: passenger("2222", 40) });
    expect(screen.getByRole("tab", { name: "참여자 3" })).toBeTruthy();
    expect(rows()[2]).toBe("승객 22222호차");
    expect(ids()).toEqual(["me", "1111", "2222"]);

    receive({ type: "moves", items: [{ ...passenger("1111", 45) }, passenger("me", 50)] });
    expect(rows()[1]).toBe("승객 11112호차");
    receive({ type: "left", passengerId: "1111" });
    receive({ type: "left", passengerId: "2222" });
    expect(ids()).toEqual(["me"]);
    expect(screen.getByText("아직 혼자 있어요")).toBeTruthy();
  });

  test("걸으면 내 자리를 알리고, 가만히 있으면 보내지 않는다", () => {
    vi.useFakeTimers();
    openOn(false);
    welcome();
    act(() => vi.advanceTimersByTime(1000));
    expect(live.send).not.toHaveBeenCalled();

    act(() => cabin().tap({ seat: { x: 0, z: 0 }, floor: { x: -8, z: 0 } }));
    ride(1);
    act(() => vi.advanceTimersByTime(100));
    expect(live.send).toHaveBeenLastCalledWith(expect.objectContaining({ type: "move" }));
    vi.useRealTimers();
  });

  test("창밖을 보는 승객은 머리 위와 목록에서 알 수 있고, 말하는 동안에는 말이 보인다", () => {
    openOn(false);
    receive({ type: "welcome", passengerId: "me", resumeKey: "r", serverTime: "2026-12-31T00:00:00Z", passengers: [passenger("me"), { ...passenger("1111"), watching: true }, passenger("2222")] });
    const clouds = () => screen.queryAllByText("👀🌆");
    expect(clouds()).toHaveLength(1);
    expect(rows().slice(1)).toEqual(["승객 1111창밖 구경 중 · 1호차", "승객 22221호차"]);

    receive({ type: "watching", passengerId: "2222", on: true });
    expect(clouds()).toHaveLength(2);
    receive({ type: "chat", id: 1, publicId: "p1", name: "승객 1111", content: "한강이다", sentAt: "2026-12-31T00:10:00Z", passengerId: "1111" });
    expect(clouds()).toHaveLength(1);

    receive({ type: "watching", passengerId: "2222", on: false });
    expect(clouds()).toHaveLength(0);
  });

  test("창밖을 보기 시작하고 그만 볼 때 알리고, 다시 연결되면 지금 상태를 알린다", () => {
    openOn(false);
    welcome();
    expect(live.send).not.toHaveBeenCalled();

    click(tool("창밖"));
    expect(live.send).toHaveBeenLastCalledWith({ type: "watch", on: true });
    live.send.mockClear();
    welcome();
    expect(live.send).toHaveBeenLastCalledWith({ type: "watch", on: true });

    click(tool("그만 보기"));
    expect(live.send).toHaveBeenLastCalledWith({ type: "watch", on: false });
  });

  test("다시 연결되면 내 화면의 자리를 지키고 서버에 다시 알린다", () => {
    vi.useFakeTimers();
    openOn(false);
    welcome();
    act(() => cabin().tap({ seat: { x: 0, z: 0 }, floor: { x: -8, z: 0 } }));
    ride(3);
    const { x } = cabin().figures[0];
    status("reconnecting");
    expect(screen.getByText("연결이 끊겨 다시 연결하고 있어요")).toBeTruthy();
    live.send.mockClear();

    status("connected");
    welcome("1111");
    act(() => vi.advanceTimersByTime(100));

    expect(screen.queryByText("연결이 끊겨 다시 연결하고 있어요")).toBeNull();
    expect(cabin().figures[0].x).toBe(x);
    expect(live.send).toHaveBeenCalledWith(expect.objectContaining({ type: "move" }));
    vi.useRealTimers();
  });

  test("다른 곳에서 타면 안내하고 첫 화면으로 갈 수 있다", () => {
    openOn(false);
    welcome();

    status("takenOver");

    expect(within(screen.getByRole("dialog")).getByText("다른 곳에서 타고 있어요")).toBeTruthy();
    click(screen.getByRole("button", { name: "첫 화면으로" }));
    expect(push).toHaveBeenCalledWith("/");
  });

  test("다른 승객과 내 이름이 바뀌면 목록에 바로 보인다", () => {
    openOn(false);
    welcome("1111");

    receive({ type: "renamed", passengerId: "1111", publicId: "p1", name: "졸린 너구리" });
    receive({ type: "renamed", passengerId: "me", publicId: "p2", name: "깬 너구리" });

    expect(rows()).toEqual(["깬 너구리 (나)1호차", "졸린 너구리1호차"]);
  });

  test("비회원이 로그인을 시작하면 방을 적어 두고 내린다", async () => {
    member.loadMe.mockResolvedValue(null);
    openOn(false);
    showPeople();

    click(await screen.findByRole("button", { name: "로그인" }));
    const kakao = screen.getByRole("link", { name: "카카오 로그인" });
    expect(kakao.getAttribute("href")).toBe("/oauth2/authorization/kakao");
    kakao.addEventListener("click", (e) => e.preventDefault());
    click(kakao);

    expect(sessionStorage.getItem("subway.returnTo")).toBe("line2");
    expect(live.leave).toHaveBeenCalled();
  });

  test("회원은 패널에서 이름을 바꾼다", async () => {
    member.loadMe.mockResolvedValue({ publicId: "p", name: "졸린 너구리", chatSuspendedUntil: null });
    openOn(false);
    showPeople();

    fireEvent.change(await screen.findByRole("textbox", { name: "내 이름" }), { target: { value: "깬 너구리" } });
    click(screen.getByRole("button", { name: "바꾸기" }));

    expect(member.saveName).toHaveBeenCalledWith("깬 너구리");
    expect(await screen.findByText("이름을 바꿨어요")).toBeTruthy();
  });

  describe("채팅", () => {
    const line = (content: string, publicId = "p1") => ({ id: content.length, publicId, name: "졸린 너구리", content, sentAt: "2026-12-31T00:10:00Z" });
    const loggedIn = () => member.loadMe.mockResolvedValue({ publicId: "p", name: "깬 너구리", chatSuspendedUntil: null });
    const openChat = async () => {
      openOn(false);
      welcome("1111");
      click(screen.getByRole("tab", { name: "채팅" }));
      return screen.findByRole("textbox", { name: "메시지" });
    };
    const send = async (text: string) => {
      const input = await openChat();
      fireEvent.change(input, { target: { value: text } });
      fireEvent.submit(input);
      return input as HTMLInputElement;
    };

    test("받은 채팅은 글자 그대로 채팅 칸과 말풍선에 보이고, 말풍선은 4초 뒤에 사라진다", async () => {
      loggedIn();
      await openChat();
      vi.useFakeTimers();

      receive({ type: "chat", passengerId: "1111", ...line("<b>안녕</b>") });

      // 채팅 칸, 말풍선, 스크린리더가 읽는 칸
      expect(screen.getAllByText(/<b>안녕<\/b>/)).toHaveLength(3);
      expect(screen.getByRole("log", { name: "새 채팅" }).textContent).toBe("졸린 너구리: <b>안녕</b>");
      act(() => vi.advanceTimersByTime(4000));
      vi.useRealTimers();
      expect(screen.getAllByText(/<b>안녕<\/b>/)).toHaveLength(2);
    });

    test("내가 보낸 채팅은 스크린리더가 다시 읽지 않는다", async () => {
      loggedIn();
      await openChat();

      receive({ type: "chat", passengerId: "me", ...line("안녕", "p") });

      expect(screen.getByRole("log", { name: "새 채팅" }).textContent).toBe("");
      expect(screen.getByText(/깬 너구리|졸린 너구리 \(나\)/)).toBeTruthy();
    });

    test("비회원이 입력칸 자리를 누르면 로그인 안내가 나온다", async () => {
      member.loadMe.mockResolvedValue(null);
      openOn(false);

      click(await screen.findByRole("button", { name: "로그인하고 채팅하기" }));

      expect(within(screen.getByRole("dialog")).getByRole("link", { name: "카카오 로그인" })).toBeTruthy();
    });

    test("보내면 입력칸이 비고, 60자를 넘으면 보내지 않는다", async () => {
      loggedIn();
      chat.sendChat.mockResolvedValue(line("안녕", "p"));
      const input = await send("안녕");
      await screen.findByText("안녕");
      expect(chat.sendChat).toHaveBeenCalledWith("line2", "안녕");
      expect(input.value).toBe("");

      fireEvent.change(input, { target: { value: "가".repeat(61) } });
      fireEvent.submit(input);
      expect(screen.getByText("60자까지 보낼 수 있어요 (지금 61자)")).toBeTruthy();
      expect(chat.sendChat).toHaveBeenCalledTimes(1);
    });

    test.each([
      [new ApiError(403, "CHAT_SUSPENDED", { until: "2027-01-07T00:00:00Z" }), "1월 7일 오전 9:00까지 채팅할 수 없어요"],
      [new ApiError(429, "CHAT_RATE_LIMITED", {}, 3), "조금 천천히요. 3초 뒤에 보낼 수 있어요"],
      [new ApiError(409, "NOT_IN_ROOM"), "지하철에 다시 연결하고 있어요. 잠시 뒤에 보내 주세요"],
      [new ApiError(400, "VALIDATION_FAILED"), "쓸 수 없는 글자가 들어 있어요"],
      [new TypeError("끊김"), "보내지 못했어요. 잠시 뒤에 다시 보내 주세요"],
    ])("거절된 까닭을 보이고 쓰던 글은 남긴다: %s", async (error, text) => {
      loggedIn();
      chat.sendChat.mockRejectedValue(error);

      const input = await send("안녕");

      expect(await screen.findByText(text)).toBeTruthy();
      expect(input.value).toBe("안녕");
    });

    test("다시 연결하거나 하루가 끝나면 채팅을 새로 읽는다", async () => {
      loggedIn();
      await openChat();
      welcome("1111");
      receive({ type: "chatCleared" });

      expect(chat.loadChat).toHaveBeenCalledTimes(3);
    });
  });

  describe("신고와 차단", () => {
    const rabbit = { publicId: "p1", name: "토끼" };
    const said = { type: "chat" as const, id: 7, passengerId: "1111", ...rabbit, content: "나쁜 말", sentAt: "2026-12-31T00:10:00Z" };
    const board = () => receive({ type: "welcome", passengerId: "me", resumeKey: "r", serverTime: "2026-12-31T00:00:00Z", passengers: [passenger("me"), { ...passenger("1111"), ...rabbit }, passenger("2222")] });
    const openChat = async () => {
      openOn(false);
      board();
      click(screen.getByRole("tab", { name: "채팅" }));
      receive(said);
      return screen.findByRole("button", { name: "토끼의 채팅 신고 또는 차단" });
    };
    const choose = (name: string) => click(within(screen.getByRole("dialog")).getByRole("button", { name }));
    beforeEach(() => member.loadMe.mockResolvedValue({ publicId: "p", name: "깬 너구리", chatSuspendedUntil: null }));

    test("신고하면 알려 주고, 이어서 차단할 수 있다", async () => {
      click(await openChat());

      choose("신고하기");

      expect(await screen.findByText("신고했어요. 관리자가 확인할게요")).toBeTruthy();
      expect(moderation.reportChat).toHaveBeenCalledWith(7);
      expect(screen.queryByRole("button", { name: "신고하기" })).toBeNull();
      expect(screen.getByRole("button", { name: "차단하기" })).toBeTruthy();
    });

    test.each([
      [new ApiError(409, "ALREADY_REPORTED"), "이미 신고한 채팅이에요"],
      [new ApiError(404, "NOT_FOUND"), "이미 지워진 채팅이에요"],
      [new TypeError("끊김"), "신고하지 못했어요. 잠시 뒤에 다시 해 주세요"],
    ])("신고가 거절된 까닭을 보인다: %s", async (error, text) => {
      moderation.reportChat.mockRejectedValue(error);
      click(await openChat());

      choose("신고하기");

      expect(await screen.findByText(text)).toBeTruthy();
    });

    test("차단하면 모습, 이름, 말풍선, 채팅이 모두 사라지고, 풀면 다시 보인다", async () => {
      click(await openChat());

      choose("차단하기");

      expect(await screen.findByText("토끼님을 차단했어요")).toBeTruthy();
      expect(moderation.block).toHaveBeenCalledWith("p1");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole("region", { name: "오늘 채팅" }));
      receive({ ...said, id: 8, content: "또 나쁜 말" });
      expect(screen.queryAllByText(/나쁜 말/)).toEqual([]);
      await waitFor(() => expect(ids()).toEqual(["me", "2222"]));

      click(screen.getByRole("tab", { name: "참여자 2" }));
      click(screen.getByRole("button", { name: "토끼 차단 풀기" }));

      expect(await screen.findByText("토끼님의 차단을 풀었어요")).toBeTruthy();
      expect(moderation.unblock).toHaveBeenCalledWith("p1");
      await waitFor(() => expect(ids()).toEqual(["me", "1111", "2222"]));
      expect(screen.queryByRole("heading", { name: "차단한 사람" })).toBeNull();
      click(screen.getByRole("tab", { name: "채팅" }));
      expect(within(screen.getByRole("tabpanel")).getByText("또 나쁜 말")).toBeTruthy();
    });

    test("전에 차단한 사람은 탈 때부터 보이지 않는다", async () => {
      moderation.loadBlocks.mockResolvedValue([rabbit]);
      openOn(false);
      board();
      showPeople();

      await screen.findByRole("heading", { name: "차단한 사람" });

      // 목록을 그린 다음에 객차에서 감춘다
      await waitFor(() => expect(ids()).toEqual(["me", "2222"]));
      expect(rows()).toEqual(["승객 me (나)1호차", "승객 22221호차", "토끼풀기"]);
    });

    test("차단 목록을 불러오지 못하면 알리고 다시 불러온다", async () => {
      moderation.loadBlocks.mockRejectedValueOnce(new TypeError("끊김")).mockResolvedValue([rabbit]);
      openOn(false);
      board();
      showPeople();

      click(await screen.findByRole("button", { name: "다시 불러오기" }));

      expect(await screen.findByRole("heading", { name: "차단한 사람" })).toBeTruthy();
    });

    test("비회원이 누르면 로그인 안내가 나오고, 내 채팅에는 버튼이 없다", async () => {
      member.loadMe.mockResolvedValue(null);
      click(await openChat());
      expect(within(screen.getByRole("dialog")).getByRole("link", { name: "카카오 로그인" })).toBeTruthy();
      expect(moderation.loadBlocks).not.toHaveBeenCalled();

      cleanup();
      member.loadMe.mockResolvedValue({ publicId: "p1", name: "토끼", chatSuspendedUntil: null });
      openOn(false);
      board();
      click(screen.getByRole("tab", { name: "채팅" }));
      receive(said);
      await screen.findByRole("textbox", { name: "메시지" });
      expect(screen.queryByRole("button", { name: /신고 또는 차단/ })).toBeNull();
    });
  });

  test("없는 방이면 첫 화면으로 보낸다", () => {
    openOn(false);
    status("refused");
    expect(push).toHaveBeenCalledWith("/");
  });

  test("내리기를 누르면 인사를 기다리지 않고 바로 내린다", () => {
    openOn(false);
    click(screen.getAllByRole("link", { name: "내리기" })[0]);
    expect(live.leave).toHaveBeenCalled();
  });

  test("속도를 재는 화면은 방에 타지 않는다", () => {
    history.replaceState(null, "", "/ride?crowd=5");
    openOn(false);
    expect(live.options).toBeNull();
    history.replaceState(null, "", "/");
  });
});
