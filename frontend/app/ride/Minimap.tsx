import { useEffect, useRef, type RefObject } from "react";
import type { Cabin } from "@/car/cabin";
import { drawMinimap, MINIMAP } from "@/car/minimap";
import styles from "./ride.module.css";

const REDRAW_MS = 100;

/** 위에서 본 두 칸. 그림이라 스크린리더에는 읽지 않는다(내 칸은 패널에 글로 있다) */
export function Minimap({ cabin }: { cabin: RefObject<Cabin | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const draw = () => {
      const g = canvas.current?.getContext("2d");
      if (g && cabin.current) drawMinimap(g, cabin.current.figures);
    };
    const timer = setInterval(draw, REDRAW_MS);
    return () => clearInterval(timer);
  }, [cabin]);

  return <canvas ref={canvas} className={styles.minimap} {...MINIMAP} data-testid="minimap" aria-hidden="true" />;
}
