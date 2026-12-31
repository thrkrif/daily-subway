const STORAGE_NAME = "subway.returnTo";

/**
 * 로그인하러 다른 사이트에 다녀오는 동안 타고 있던 방을 적어 둔다(API 2장). 탭마다 따로다.
 * 저장할 수 없는 브라우저에서는 첫 화면에 머문다.
 */
export function rememberRoom(room: string) {
  try {
    sessionStorage.setItem(STORAGE_NAME, room);
  } catch {}
}

export function rememberedRoom(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_NAME);
  } catch {
    return null;
  }
}

export function forgetRoom() {
  try {
    sessionStorage.removeItem(STORAGE_NAME);
  } catch {}
}
