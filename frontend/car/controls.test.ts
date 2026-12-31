import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { watchControls } from "./controls";

const on = { drag: vi.fn(), zoom: vi.fn(), tap: vi.fn(), steer: vi.fn(), toggleSeat: vi.fn() };
let canvas: HTMLCanvasElement;
let stop: () => void;

beforeEach(() => {
  vi.clearAllMocks();
  canvas = document.createElement("canvas");
  canvas.setPointerCapture = () => {};
  document.body.replaceChildren(canvas);
  stop = watchControls(canvas, on);
});
afterEach(() => stop());

const pointer = (type: string, clientX: number, clientY = 0, pointerId = 1) =>
  canvas.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId }));
const key = (type: string, code: string, target: EventTarget = document.body, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...init }));

test("움직이지 않고 떼면 누르기, 움직이면 끌기다", () => {
  pointer("pointerdown", 10);
  pointer("pointermove", 13);
  pointer("pointerup", 13);
  expect(on.tap).toHaveBeenCalledWith(13, 0);
  expect(on.drag).not.toHaveBeenCalled();

  pointer("pointerdown", 10);
  pointer("pointermove", 60);
  pointer("pointerup", 60);
  expect(on.drag).toHaveBeenCalledWith(50, 0);
  expect(on.tap).toHaveBeenCalledTimes(1);
});

test("두 손가락을 벌리면 가까이 보고, 뗄 때 걷지 않는다", () => {
  pointer("pointerdown", 0, 0, 1);
  pointer("pointerdown", 100, 0, 2);
  pointer("pointermove", 101, 0, 2);
  pointer("pointermove", 202, 0, 2);
  pointer("pointerup", 0, 0, 1);
  pointer("pointerup", 202, 0, 2);

  expect(on.zoom).toHaveBeenLastCalledWith(0.5);
  expect(on.tap).not.toHaveBeenCalled();
});

test("누른 방향키를 합치고, 모두 떼거나 창을 벗어나면 멈춘다", () => {
  key("keydown", "ArrowRight");
  key("keydown", "KeyW");
  expect(on.steer).toHaveBeenLastCalledWith({ x: 1, z: -1 });
  key("keyup", "KeyW");
  expect(on.steer).toHaveBeenLastCalledWith({ x: 1, z: 0 });

  window.dispatchEvent(new Event("blur"));
  expect(on.steer).toHaveBeenLastCalledWith(null);
});

test("Space 로 앉되, 버튼과 입력칸의 키는 가로채지 않는다", () => {
  const button = document.body.appendChild(document.createElement("button"));
  const input = document.body.appendChild(document.createElement("input"));
  key("keydown", "Space");
  key("keydown", "Space", button);
  key("keydown", "Space", input);
  expect(on.toggleSeat).toHaveBeenCalledTimes(1);

  key("keydown", "ArrowLeft", input);
  key("keydown", "KeyD", document.body, { metaKey: true });
  expect(on.steer).not.toHaveBeenCalled();
  key("keydown", "ArrowLeft", button);
  expect(on.steer).toHaveBeenCalledTimes(1);
});
