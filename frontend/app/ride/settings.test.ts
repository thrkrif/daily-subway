import { beforeEach, expect, test, vi } from "vitest";
import { loadNpcCount, loadQuality, saveNpcCount, saveQuality } from "./settings";

beforeEach(() => localStorage.clear());

test("고른 값을 기기에 기억한다", () => {
  saveNpcCount(0);
  saveQuality("light");

  expect(loadNpcCount()).toBe(0);
  expect(loadQuality()).toBe("light");
});

test("고른 적이 없거나 모르는 값이면 처음 값을 쓴다", () => {
  expect(loadNpcCount()).toBe(10);
  expect(loadQuality()).toBe("high");

  localStorage.setItem("subway.npcCount", "7");
  expect(loadNpcCount()).toBe(10);
});

test("저장할 수 없는 브라우저에서도 멈추지 않는다", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("막힘", "SecurityError");
  });

  expect(() => saveNpcCount(20)).not.toThrow();
});
