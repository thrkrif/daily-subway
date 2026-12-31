import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import HomePage from "./page";

const router = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const loadRide = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("./ride/loadRide", () => ({ loadRide }));
vi.mock("@/api/me", () => ({ loadMe: () => new Promise(() => {}) }));

const pick = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));

test("처음에는 2호선이고 탈 수 있다", () => {
  render(<HomePage />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("2호선");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "지하철 타기" }).disabled).toBe(false);
  expect(screen.getByRole("heading", { name: "2호선 순환선, 43개 역" })).toBeTruthy();
  expect(screen.queryByText(/급행 정차역/)).toBeNull();
});

test.each([
  [/^1호선/, "1호선은 준비 중이에요", "1호선, 102개 역"],
  [/^수인분당선/, "수인분당선은 준비 중이에요", "수인분당선, 63개 역"],
])("%s 은 구경만 할 수 있다", (name, button, map) => {
  render(<HomePage />);

  pick(name);

  expect(screen.getByRole<HTMLButtonElement>("button", { name: button }).disabled).toBe(true);
  expect(screen.getByRole("heading", { name: map })).toBeTruthy();
});

test("노선을 바꾸면 사진과 출처, 급행 안내가 따라 바뀐다", () => {
  render(<HomePage />);

  pick(/^수인분당선/);

  expect(screen.getByAltText(/오이도/).getAttribute("src")).toBe("/images/oido-lighthouse-1280.jpg");
  expect(screen.getByRole("link", { name: "VaneTrz20" })).toBeTruthy();
  expect(screen.getByText(/급행 정차역/)).toBeTruthy();
});

test("개인정보 처리방침을 연다", () => {
  render(<HomePage />);

  expect(screen.getByRole("link", { name: "개인정보 처리방침" }).getAttribute("href")).toBe("/privacy");
});

test("타면 페이지를 새로 열지 않고 고른 노선의 방으로 간다", () => {
  render(<HomePage />);

  fireEvent.click(screen.getByRole("button", { name: "지하철 타기" }));

  expect(router.push).toHaveBeenCalledWith("/ride?line=line2");
});

test("첫 화면을 보는 동안 지하철 안 화면을 미리 받는다", () => {
  vi.useFakeTimers();
  render(<HomePage />);
  expect(loadRide).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1000);

  expect(loadRide).toHaveBeenCalledOnce();
  vi.useRealTimers();
});

test("스크립트를 받기 전에 눌러도 고른 노선으로 탄다", () => {
  render(<HomePage />);
  const form = screen.getByRole("button", { name: "지하철 타기" }).closest("form")!;

  expect(form.getAttribute("action")).toBe("/ride");
  expect([...new FormData(form).entries()]).toEqual([["line", "line2"]]);
});
