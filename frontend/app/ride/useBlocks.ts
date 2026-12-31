import { useCallback, useEffect, useMemo, useState } from "react";
import type { Me } from "@/api/me";
import { block, loadBlocks, unblock, type Blocked } from "@/api/moderation";

/** 내가 차단한 사람. 서버는 모두에게 같은 것을 보내므로 숨기는 일은 화면이 한다(ARCHITECTURE 4.3) */
export function useBlocks(me: Me | null | undefined) {
  const [items, setItems] = useState<readonly Blocked[]>([]);
  const [failed, setFailed] = useState(false);
  const member = me?.name ? me.publicId : null;

  const load = useCallback(
    () =>
      loadBlocks().then(
        (blocked) => {
          setItems(blocked);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [],
  );

  useEffect(() => {
    if (member) void load();
  }, [member, load]);

  /** 거절되면 던진다 */
  const add = useCallback(async (person: Blocked) => {
    await block(person.publicId);
    setItems((now) => [person, ...now.filter(({ publicId }) => publicId !== person.publicId)]);
  }, []);

  /** 거절되면 던진다 */
  const remove = useCallback(async (person: Blocked) => {
    await unblock(person.publicId);
    setItems((now) => now.filter(({ publicId }) => publicId !== person.publicId));
  }, []);

  const ids = useMemo<ReadonlySet<string | null>>(() => new Set(items.map(({ publicId }) => publicId)), [items]);
  return { items, ids, failed, load, add, remove };
}
