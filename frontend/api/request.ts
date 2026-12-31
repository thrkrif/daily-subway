/** 서버가 거절한 요청. 보여 줄 문구는 화면이 `code` 를 보고 정한다(API 1장) */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    /** 정지가 풀리는 시각처럼 오류마다 다른 값 */
    readonly details: Record<string, unknown> = {},
    /** 기다리면 되는 오류면 그 초 */
    readonly retryAfter: number | null = null,
  ) {
    super(code ?? `HTTP ${status}`);
  }
}

/** 같은 출처의 API 를 부른다. 본문이 없는 응답은 `undefined` 를 돌려준다 */
export async function request<T = void>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body);
  const text = await response.text();
  if (response.ok) return (text ? JSON.parse(text) : undefined) as T;
  throw toError(response, text);
}

async function send(method: string, path: string, body: unknown, again = false): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = method === "GET" ? null : csrfToken();
  if (token) headers["X-XSRF-TOKEN"] = token;

  const response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  // 토큰이 없었거나 바뀌었으면 서버가 이 응답으로 새로 준다. 그것으로 한 번 더 보낸다(API 1장)
  if (method !== "GET" && response.status === 403 && !again && csrfToken() !== token) return send(method, path, body, true);
  return response;
}

function toError({ status, headers }: Response, text: string): ApiError {
  try {
    const { code, ...details } = JSON.parse(text);
    return new ApiError(status, code ?? null, details, Number(headers.get("Retry-After")) || null);
  } catch {
    // 서버 앞의 프록시가 답한 것이다
    return new ApiError(status, null);
  }
}

/** 서버가 쿠키로 준 값을 머리글에 실어 보내야 이 화면이 보낸 요청으로 본다(API 1장) */
function csrfToken(): string | null {
  const cookie = document.cookie.split("; ").find((each) => each.startsWith("XSRF-TOKEN="));
  return cookie ? decodeURIComponent(cookie.slice("XSRF-TOKEN=".length)) : null;
}
