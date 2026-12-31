import type { ChatLine } from "@/api/chat";
import type { Rider } from "@/car/cabin";
import { toTileX, toTileY, toWorldX, toWorldZ } from "@/car/layout";

/** 서버와 주고받는 메시지. 원본은 API 5장이다 */
export type Passenger = {
  passengerId: string;
  /** 비회원이면 null */
  publicId: string | null;
  name: string;
  x: number;
  y: number;
  angle: number;
  seat: number | null;
  /** 창밖을 보는 중 */
  watching: boolean;
};
export type Move = Pick<Passenger, "passengerId" | "x" | "y" | "angle" | "seat">;

export type ServerMessage =
  | { type: "welcome"; passengerId: string; resumeKey: string; serverTime: string; passengers: Passenger[] }
  | { type: "joined"; passenger: Passenger }
  | { type: "left"; passengerId: string }
  | { type: "moves"; items: Move[] }
  | { type: "watching"; passengerId: string; on: boolean }
  | { type: "renamed"; passengerId: string; publicId: string; name: string }
  | ({ type: "chat"; passengerId: string | null } & ChatLine)
  | { type: "chatCleared" }
  | { type: "seatTaken"; seat: number }
  | { type: "pong" };

export type ClientMessage =
  | { type: "join"; room: string; resumeKey?: string }
  | { type: "move"; x: number; y: number; angle: number }
  | { type: "sit"; seat: number }
  | { type: "watch"; on: boolean }
  | { type: "leave" }
  | { type: "ping" };

/** 모르는 `type` 도 돌려준다. 받는 쪽이 아는 것만 처리한다 */
export function readMessage(text: string): ServerMessage | null {
  try {
    const message: unknown = JSON.parse(text);
    return message !== null && typeof message === "object" && "type" in message ? (message as ServerMessage) : null;
  } catch {
    return null;
  }
}

const RADIAN = Math.PI / 180;
const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function toRider({ passengerId, x, y, angle, seat }: Move): Rider {
  return { id: passengerId, x: toWorldX(x), z: toWorldZ(y), facing: angle * RADIAN, seat };
}

export function toMove({ x, z, facing }: Pick<Rider, "x" | "z" | "facing">) {
  const angle = Math.round(facing / RADIAN) % 360;
  return { x: between(toTileX(x), 1, 58), y: between(toTileY(z), 5, 13), angle: (angle + 360) % 360 };
}
