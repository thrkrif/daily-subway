import { expect, test } from "vitest";
import { line1, line2, suinbundang } from "./lines";

test("2호선은 43개 역이고 역마다 소요시간이 있다", () => {
  expect(line2.stations).toHaveLength(43);
  expect(new Set(line2.stations).size).toBe(43);
  expect(Object.keys(line2.run).sort()).toEqual([...line2.stations].sort());
});

test("한강 구간과 갈아타는 역은 노선에 있는 역이다", () => {
  const line1Stations = [...line1.trunk, ...line1.gyeongin, ...line1.gyeongbu, ...line1.spurs.map((s) => s.to)];

  expect(line2.stations).toEqual(expect.arrayContaining([...line2.river.inner, ...Object.keys(line2.transfers)]));
  expect(line1Stations).toEqual(expect.arrayContaining(Object.keys(line1.transfers)));
  expect(suinbundang.stations).toEqual(expect.arrayContaining([...suinbundang.express, ...Object.keys(suinbundang.transfers)]));
});
