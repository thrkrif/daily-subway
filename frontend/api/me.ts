import { request } from "./request";

/** 로그인한 회원(API 3장) */
export type Me = {
  publicId: string;
  /** 이름을 정하기 전이면 null */
  name: string | null;
  chatSuspendedUntil: string | null;
};

/** 로그인하지 않았으면 null */
export const loadMe = async () => (await request<{ member: Me | null }>("GET", "/api/v1/me")).member;
export const saveName = (name: string) => request("PUT", "/api/v1/me/name", { name });
/** 탈퇴한다. 되돌릴 수 없다 */
export const leave = () => request("DELETE", "/api/v1/me");
export const logout = () => request("POST", "/api/v1/auth/logout");
