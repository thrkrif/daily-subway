import { useCallback, useEffect, useState } from "react";
import { leave, loadMe, logout, saveName, type Me } from "@/api/me";

/** 로그인한 회원. `undefined` 는 아직 모르는 것, `null` 은 로그인하지 않은 것이다 */
export function useMe() {
  const [me, setMe] = useState<Me | null>();

  useEffect(() => {
    let here = true;
    const settle = (member: Me | null) => here && setMe(member);
    // 서버에 닿지 않으면 로그인하지 않은 것과 같이 다룬다
    loadMe().then(settle, () => settle(null));
    return () => {
      here = false;
    };
  }, []);

  const rename = useCallback(async (name: string) => {
    await saveName(name);
    setMe((now) => now && { ...now, name: name.trim() });
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setMe(null);
  }, []);

  const quit = useCallback(async () => {
    await leave();
    setMe(null);
  }, []);

  return { me, rename, signOut, quit };
}
