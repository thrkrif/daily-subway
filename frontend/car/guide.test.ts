import { describe, expect, test } from "vitest";
import { line2 } from "@/lines/lines";
import { announce, nearbyStops } from "./guide";
import { createTrainClock } from "./trainClock";

const clock = createTrainClock(line2);
/** 영등포구청을 떠난 뒤의 초. 당산까지 90초, 당산에서 20초 선다 */
const at = (seconds: number) => clock.at(seconds * 1000);
const say = (seconds: number) => announce(at(seconds), line2.stations);

describe("천장 LED", () => {
  test.each([
    [2, "다음 역은 당산역입니다", "영등포구청역 출발"],
    [10, "다음 역은 당산역입니다", "도착까지 약 1분 30초"],
    [31, "다음 역은 당산역입니다", "도착까지 약 1분"],
    [70, "다음 역은 당산역입니다", "도착까지 약 30초"],
    [87, "곧 당산역에 도착합니다", "내리실 문은 왼쪽입니다"],
    [95, "이번 역은 당산역입니다", "내리실 문은 왼쪽입니다"],
    [108, "이번 역은 당산역입니다", "문이 닫힙니다"],
    [111, "다음 역은 합정역입니다", "당산역 출발"],
  ])("%s초: %s / %s", (seconds, main, sub) => {
    expect(say(seconds)).toMatchObject({ main, sub });
  });

  test("달리는 동안 남은 시간이 바뀌어도 읽는 말은 그대로다", () => {
    expect(new Set([1, 10, 31, 70].map((seconds) => say(seconds).spoken))).toEqual(new Set(["다음 역은 당산역입니다."]));
    expect(say(108).spoken).toBe(say(95).spoken);
  });
});

test("노선은 앞뒤 두 역씩이고, 첫 역 앞은 마지막 역이다", () => {
  const { stations } = line2;

  expect(nearbyStops(at(10), stations)).toEqual([
    { station: stations.at(-1), state: "past" },
    { station: "영등포구청", state: "left" },
    { station: "당산", state: "next" },
    { station: "합정", state: "ahead" },
    { station: "홍대입구", state: "ahead" },
  ]);
  expect(nearbyStops(at(95), stations)[2]).toEqual({ station: "당산", state: "here" });
});
