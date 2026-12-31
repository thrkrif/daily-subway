/** 끌기, 두 손가락 벌리기, 휠을 둘러보기로 바꾼다. 돌려준 함수를 부르면 멈춘다. */
export function watchLookAround(
  canvas: HTMLCanvasElement,
  on: { drag(dx: number, dy: number): void; zoom(factor: number): void },
): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  const controller = new AbortController();
  const { signal } = controller;

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch = 0;
  }, { signal });

  canvas.addEventListener("pointermove", (e) => {
    const point = pointers.get(e.pointerId);
    if (!point) return;
    const dx = e.clientX - point.x, dy = e.clientY - point.y;
    point.x = e.clientX;
    point.y = e.clientY;
    if (pointers.size === 1) {
      on.drag(dx, dy);
      return;
    }
    const [a, b] = [...pointers.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch && distance) on.zoom(pinch / distance);
    pinch = distance;
  }, { signal });

  const release = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinch = 0;
  };
  canvas.addEventListener("pointerup", release, { signal });
  canvas.addEventListener("pointercancel", release, { signal });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    on.zoom(Math.exp(e.deltaY * 0.0012));
  }, { signal, passive: false });

  return () => controller.abort();
}
