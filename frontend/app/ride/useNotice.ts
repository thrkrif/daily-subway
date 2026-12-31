import { useCallback, useEffect, useState } from "react";

/** 잠깐 보였다가 사라지는 안내. 사라지는 동안에도 글자가 남아 있도록 `on` 을 따로 둔다 */
export function useNotice(ms: number, first = "") {
  const [notice, setNotice] = useState({ text: first, on: first !== "" });

  useEffect(() => {
    if (!notice.on) return;
    const timer = setTimeout(() => setNotice({ ...notice, on: false }), ms);
    return () => clearTimeout(timer);
  }, [notice, ms]);

  const show = useCallback((text: string) => setNotice({ text, on: true }), []);
  return [notice, show] as const;
}
