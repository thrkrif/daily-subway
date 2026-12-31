import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import HomePage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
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

test("타기 버튼은 고른 노선을 방 이름으로 넘긴다", () => {
  render(<HomePage />);
  const form = screen.getByRole("button", { name: "지하철 타기" }).closest("form")!;

  expect(form.getAttribute("action")).toBe("/ride");
  expect([...new FormData(form).entries()]).toEqual([["line", "line2"]]);
});
