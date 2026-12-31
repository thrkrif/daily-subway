import type { Rider } from "@/car/cabin";
import { toMove, type ClientMessage } from "./messages";

type Me = Pick<Rider, "x" | "z" | "facing" | "seat">;

export type Reporter = {
  /** 내 모습이 마지막으로 알린 것과 다르면 보낸다 */
  report(me: Me): void;
  /** 새로 연결했다. 서버가 아는 내 모습이 있으면 넘긴다 */
  reset(known?: Me): void;
};

const MIN_DISTANCE = 0.02;
const MIN_TURN = 0.05;

/** 움직일 때만 서버에 알린다(API 5.1) */
export function createReporter(send: (message: ClientMessage) => void): Reporter {
  let sent: Me | null = null;

  const isSame = (a: Me, b: Me) =>
    a.seat === b.seat && (a.seat !== null || (Math.hypot(a.x - b.x, a.z - b.z) < MIN_DISTANCE && Math.abs(a.facing - b.facing) < MIN_TURN));

  return {
    report({ x, z, facing, seat }) {
      const me = { x, z, facing, seat };
      if (sent && isSame(sent, me)) return;
      sent = me;
      send(seat === null ? { type: "move", ...toMove(me) } : { type: "sit", seat });
    },
    reset(known) {
      sent = known ? { ...known } : null;
    },
  };
}
