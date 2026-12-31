import type { Spot } from "./floor";

export type Controls = {
  drag(dx: number, dy: number): void;
  zoom(factor: number): void;
  /** 끌지 않고 눌렀다 뗀 곳. 화면 왼쪽 위에서 잰 픽셀 */
  tap(clientX: number, clientY: number): void;
  /** 누르고 있는 방향. x 는 화면 오른쪽, z 는 화면 앞(아래)쪽. 모두 떼면 null */
  steer(direction: Spot | null): void;
  toggleSeat(): void;
};

/** 이만큼 움직이기 전까지는 끌기가 아니라 누르기로 본다(픽셀) */
const DRAG_START = 8;

const DIRECTIONS: Record<string, Spot> = {
  ArrowUp: { x: 0, z: -1 }, KeyW: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 }, KeyS: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 }, KeyA: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 }, KeyD: { x: 1, z: 0 },
};

/** 마우스, 터치, 키보드를 객차의 동작으로 바꾼다. 돌려준 함수를 부르면 멈춘다. */
export function watchControls(canvas: HTMLCanvasElement, on: Controls): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  watchPointers(canvas, on, signal);
  watchKeys(on, signal);
  return () => controller.abort();
}

function watchPointers(canvas: HTMLCanvasElement, on: Controls, signal: AbortSignal) {
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let pinch = 0;

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    // 두 손가락을 댄 적이 있으면 뗄 때 누르기로 보지 않는다
    moved = pointers.size ? Infinity : 0;
    pinch = 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }, { signal });

  canvas.addEventListener("pointermove", (e) => {
    const point = pointers.get(e.pointerId);
    if (!point) return;
    const dx = e.clientX - point.x, dy = e.clientY - point.y;
    point.x = e.clientX;
    point.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 1) {
      if (moved >= DRAG_START) on.drag(dx, dy);
      return;
    }
    const [a, b] = [...pointers.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch && distance) on.zoom(pinch / distance);
    pinch = distance;
  }, { signal });

  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    pinch = 0;
    if (e.type === "pointerup" && !pointers.size && moved < DRAG_START) on.tap(e.clientX, e.clientY);
  };
  canvas.addEventListener("pointerup", release, { signal });
  canvas.addEventListener("pointercancel", release, { signal });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    on.zoom(Math.exp(e.deltaY * 0.0012));
  }, { signal, passive: false });
}

function watchKeys(on: Controls, signal: AbortSignal) {
  const pressed = new Set<string>();
  const steer = () => {
    const direction = { x: 0, z: 0 };
    for (const code of pressed) {
      direction.x += DIRECTIONS[code].x;
      direction.z += DIRECTIONS[code].z;
    }
    on.steer(direction.x || direction.z ? direction : null);
  };

  addEventListener("keydown", (e) => {
    // 글을 쓰거나 고르는 칸의 키와 Ctrl+D 같은 단축키는 건드리지 않는다
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    if (e.code in DIRECTIONS) {
      e.preventDefault();
      if (e.repeat) return;
      pressed.add(e.code);
      steer();
    } else if (e.code === "Space" && !target?.closest("button, a")) {
      e.preventDefault();
      if (!e.repeat) on.toggleSeat();
    }
  }, { signal });
  addEventListener("keyup", (e) => {
    if (pressed.delete(e.code)) steer();
  }, { signal });
  addEventListener("blur", () => {
    pressed.clear();
    steer();
  }, { signal });
}
