import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/api/request";
import { Account } from "./Account";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const api = vi.hoisted(() => ({ loadMe: vi.fn(), saveName: vi.fn(), logout: vi.fn(), leave: vi.fn() }));
vi.mock("@/api/me", () => api);

const member = (name: string | null) => ({ publicId: "p", name, chatSuspendedUntil: null });
/** @param login 로그인하고 돌아온 결과 */
const open = (me: ReturnType<typeof member> | null, login?: "done" | "failed", room?: string) => {
  history.replaceState(null, "", login ? `/?login=${login}` : "/");
  if (room) sessionStorage.setItem("subway.returnTo", room);
  api.loadMe.mockResolvedValue(me);
  render(<Account />);
};
const button = (name: string) => screen.findByRole("button", { name });
const nameIt = async (name: string) => {
  fireEvent.change(await screen.findByRole("textbox", { name: "이름" }), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "정하기" }));
};

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});

test("로그인하지 않았으면 카카오와 구글을 고를 수 있다", async () => {
  open(null);
  fireEvent.click(await button("로그인"));

  expect(screen.getByRole("link", { name: "카카오 로그인" }).getAttribute("href")).toBe("/oauth2/authorization/kakao");
  expect(screen.getByRole("link", { name: "Google로 로그인" }).getAttribute("href")).toBe("/oauth2/authorization/google");
});

test("서버에 닿지 않아도 첫 화면은 쓸 수 있다", async () => {
  history.replaceState(null, "", "/");
  api.loadMe.mockRejectedValue(new Error("끊김"));
  render(<Account />);

  expect(await button("로그인")).toBeTruthy();
});

test("로그아웃하면 다시 로그인 버튼이 보인다", async () => {
  open(member("졸린 너구리"));
  expect(await screen.findByText("졸린 너구리")).toBeTruthy();

  fireEvent.click(await button("로그아웃"));

  expect(await button("로그인")).toBeTruthy();
});

test("로그아웃하지 못하면 아직 로그인되어 있다고 알린다", async () => {
  open(member("졸린 너구리"));
  api.logout.mockRejectedValue(new ApiError(502, null));

  fireEvent.click(await button("로그아웃"));

  expect(await screen.findByText("로그아웃하지 못했어요")).toBeTruthy();
  expect(screen.getByText("졸린 너구리")).toBeTruthy();
});

describe("탈퇴", () => {
  const ask = async (name: string | null = "졸린 너구리") => {
    open(member(name));
    fireEvent.click(await button(name ?? "이름 정하기"));
    fireEvent.click(await button("탈퇴하기"));
  };

  test("무엇이 지워지는지 알리고, 그만둘 수 있다", async () => {
    await ask();

    expect(screen.getByRole("heading", { name: "정말 탈퇴할까요?" })).toBeTruthy();
    expect(screen.getByText(/되돌릴 수 없어요/)).toBeTruthy();
    fireEvent.click(await button("그만두기"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.leave).not.toHaveBeenCalled();
  });

  test.each(["졸린 너구리", null])("한 번 더 누르면 탈퇴하고 로그아웃된다 (이름 %s)", async (name) => {
    await ask(name);

    fireEvent.click(await button("탈퇴하기"));

    expect(await screen.findByText("탈퇴했어요")).toBeTruthy();
    expect(api.leave).toHaveBeenCalledOnce();
    expect(await button("로그인")).toBeTruthy();
  });

  test("탈퇴하지 못하면 알리고 로그인은 그대로다", async () => {
    api.leave.mockRejectedValue(new TypeError("끊김"));
    await ask();

    fireEvent.click(await button("탈퇴하기"));

    expect(await screen.findByText("탈퇴하지 못했어요. 잠시 뒤에 다시 해 주세요")).toBeTruthy();
    expect(await button("로그아웃")).toBeTruthy();
  });
});

test("내 이름을 눌러 이름을 바꾼다", async () => {
  open(member("졸린 너구리"));
  fireEvent.click(await button("졸린 너구리"));

  fireEvent.change(screen.getByRole("textbox", { name: "지하철에서 쓰는 이름" }), { target: { value: "깬 너구리" } });
  fireEvent.click(await button("바꾸기"));

  expect(await button("깬 너구리")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
});

describe("로그인하고 돌아오면", () => {
  test("이름이 있으면 타던 방으로 바로 간다", async () => {
    open(member("졸린 너구리"), "done", "line2");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/ride?line=line2"));
    expect(sessionStorage.getItem("subway.returnTo")).toBeNull();
    expect(location.search).toBe("");
  });

  test("타던 방이 없으면 첫 화면에 머문다", async () => {
    open(member("졸린 너구리"), "done");

    expect(await button("로그아웃")).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  test("처음이면 이름을 정한 뒤에 타던 방으로 간다", async () => {
    open(member(null), "done", "line2");

    await nameIt("  졸린 너구리 ");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/ride?line=line2"));
    expect(screen.getByText("졸린 너구리")).toBeTruthy();
  });

  test.each([
    ["취소했으면", null, "failed"],
    ["로그인이 남아 있지 않으면", null, "done"],
  ] as const)("%s 까닭을 알리고 타던 지하철로 갈 수 있다", async (_, me, login) => {
    open(me, login, "line2");

    expect(await screen.findByText("로그인하지 못했어요")).toBeTruthy();
    fireEvent.click(await button("타던 지하철로"));

    expect(router.push).toHaveBeenCalledWith("/ride?line=line2");
  });
});

describe("이름", () => {
  test.each(["   ", "열 글자를 넘는 긴 이름"])("'%s' 은 보내지 않고 길이를 알린다", async (name) => {
    open(member(null), "done");
    await nameIt(name);

    expect(screen.getByText("이름은 1자에서 10자까지 쓸 수 있어요")).toBeTruthy();
    expect(api.saveName).not.toHaveBeenCalled();
  });

  test.each([
    [new ApiError(400, "VALIDATION_FAILED"), "쓸 수 없는 글자가 들어 있어요"],
    [new ApiError(401, "UNAUTHENTICATED"), "로그인이 끝났어요. 첫 화면에서 다시 로그인해 주세요"],
    [new TypeError("끊김"), "저장하지 못했어요. 잠시 뒤에 다시 해 주세요"],
  ])("거절된 까닭을 알린다: %s", async (error, text) => {
    api.saveName.mockRejectedValue(error);
    open(member(null), "done");
    await nameIt("너구리");

    expect(await screen.findByText(text)).toBeTruthy();
  });

  test("나중에 정해도 되고, 위 막대에서 다시 열 수 있다", async () => {
    open(member(null), "done");
    fireEvent.click(await button("나중에 정하기"));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(await button("이름 정하기"));

    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
