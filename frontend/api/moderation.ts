import { request } from "./request";

/** 내가 차단한 사람(API 4장) */
export type Blocked = { publicId: string; name: string };

const pathOf = (publicId: string) => `/api/v1/me/blocks/${encodeURIComponent(publicId)}`;

export const reportChat = (messageId: number) => request("POST", "/api/v1/reports", { messageId });
export const loadBlocks = async () => (await request<{ items: Blocked[] }>("GET", "/api/v1/me/blocks")).items;
export const block = (publicId: string) => request("PUT", pathOf(publicId));
export const unblock = (publicId: string) => request("DELETE", pathOf(publicId));
