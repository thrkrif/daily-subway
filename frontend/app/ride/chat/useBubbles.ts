import { useCallback, useEffect, useRef, useState } from "react";

/** PRD P-05 */
const BUBBLE_MS = 4000;

/** 승객마다 방금 한 말. 새로 말하면 앞의 것을 대신한다 */
export function useBubbles() {
  const [bubbles, setBubbles] = useState<ReadonlyMap<string, string>>(new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((timer) => clearTimeout(timer));
  }, []);

  const say = useCallback((passengerId: string, text: string) => {
    clearTimeout(timers.current.get(passengerId));
    setBubbles((now) => new Map(now).set(passengerId, text));
    const hide = () => setBubbles((now) => new Map([...now].filter(([id]) => id !== passengerId)));
    timers.current.set(passengerId, setTimeout(hide, BUBBLE_MS));
  }, []);

  return { bubbles, say };
}
