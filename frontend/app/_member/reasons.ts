import { ApiError } from "@/api/request";

/** 한 줄 글의 길이. 이모지도 한 글자로 센다. 서버와 같다 */
export const lengthOf = (text: string) => [...text.trim()].length;

/**
 * 서버가 거절한 까닭을 사람의 말로 바꾼다.
 *
 * @param otherwise 까닭을 모를 때의 말
 * @param more 화면마다 더 다루는 오류
 */
export function reasonOf(error: unknown, otherwise: string, more: Record<string, (error: ApiError) => string> = {}): string {
  if (!(error instanceof ApiError) || !error.code) return otherwise;
  if (error.code in more) return more[error.code](error);
  if (error.code === "VALIDATION_FAILED") return "쓸 수 없는 글자가 들어 있어요";
  if (error.code === "UNAUTHENTICATED") return "로그인이 끝났어요. 첫 화면에서 다시 로그인해 주세요";
  return otherwise;
}
