import { request } from "./request";

/** 채팅 한 건(API 4장). `chat` 메시지도 같은 모양이다 */
export type ChatLine = {
  id: number;
  publicId: string;
  /** 보낼 때의 이름 */
  name: string;
  content: string;
  sentAt: string;
};

/** 최근 것부터 담겨 있다. `nextBefore` 가 null 이면 더 없다 */
export type ChatPage = { items: ChatLine[]; nextBefore: number | null };

const pathOf = (room: string) => `/api/v1/rooms/${encodeURIComponent(room)}/messages`;

/** 오늘 채팅을 읽는다. `before` 를 넘기면 그보다 앞의 것을 읽는다 */
export const loadChat = (room: string, before?: number) =>
  request<ChatPage>("GET", before === undefined ? pathOf(room) : `${pathOf(room)}?before=${before}`);
export const sendChat = (room: string, content: string) => request<ChatLine>("POST", pathOf(room), { content });
