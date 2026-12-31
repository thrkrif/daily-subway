export type ServerClock = {
  /** 서버가 보낸 시각(ISO-8601)으로 기기 시계와의 차이를 다시 잰다. */
  sync(serverTime: string): void;
  /** 서버 기준의 지금(1970년부터 흐른 밀리초) */
  now(): number;
};

/** 기기 시계가 틀려도 모두 같은 열차 위치를 보게 한다(ARCHITECTURE 4.2). */
export function createServerClock(deviceNow: () => number = Date.now): ServerClock {
  let offset = 0;
  return {
    sync(serverTime) {
      const server = Date.parse(serverTime);
      if (!Number.isNaN(server)) {
        offset = server - deviceNow();
      }
    },
    now: () => deviceNow() + offset,
  };
}
