import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { loadMe, logout, saveName } from "./me";

const fetchMock = vi.fn();
const answer = (status: number, body = "", headers = {}) =>
  fetchMock.mockResolvedValueOnce({ ok: status < 400, status, headers: new Headers(headers), text: async () => body });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = "XSRF-TOKEN=a%2Fb";
});
afterEach(() => vi.unstubAllGlobals());

test("읽을 때는 CSRF 토큰을 싣지 않고, 바꿀 때만 싣는다", async () => {
  answer(200, '{"member":null}');
  expect(await loadMe()).toBeNull();
  expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/me", { method: "GET", headers: {}, body: undefined });

  answer(204);
  await saveName("졸린 너구리");
  expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/me/name", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-XSRF-TOKEN": "a/b" },
    body: '{"name":"졸린 너구리"}',
  });
});

test("거절되면 서버가 준 오류 코드와 딸린 값을 넘긴다", async () => {
  answer(403, '{"title":"정지","code":"CHAT_SUSPENDED","until":"2027-01-07T00:00:00Z"}');
  await expect(logout()).rejects.toMatchObject({ status: 403, code: "CHAT_SUSPENDED", details: { until: "2027-01-07T00:00:00Z" } });
});

test("기다리면 되는 오류에는 기다릴 초가 있다", async () => {
  answer(429, '{"code":"CHAT_RATE_LIMITED"}', { "Retry-After": "3" });
  await expect(logout()).rejects.toMatchObject({ code: "CHAT_RATE_LIMITED", retryAfter: 3 });
});

test("CSRF 토큰이 바뀌었으면 새 것으로 한 번만 더 보낸다", async () => {
  fetchMock.mockImplementationOnce(async () => {
    document.cookie = "XSRF-TOKEN=new";
    return { ok: false, status: 403, headers: new Headers(), text: async () => '{"code":"CSRF_INVALID"}' };
  });
  answer(403, '{"code":"CSRF_INVALID"}');

  await expect(logout()).rejects.toMatchObject({ code: "CSRF_INVALID" });

  expect(fetchMock.mock.calls.map(([, { headers }]) => headers["X-XSRF-TOKEN"])).toEqual(["a/b", "new"]);
});

test("서버가 꺼져 프록시가 대신 답하면 코드 없이 넘긴다", async () => {
  answer(502, "<html>");
  await expect(loadMe()).rejects.toMatchObject({ status: 502, code: null });
});
