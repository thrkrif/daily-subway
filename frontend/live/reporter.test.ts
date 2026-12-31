import { expect, test, vi } from "vitest";
import { createReporter } from "./reporter";

const at = (x: number, seat: number | null = null) => ({ x, z: 0, facing: 0, seat });

test("움직였을 때만 보낸다", () => {
  const send = vi.fn();
  const reporter = createReporter(send);
  reporter.report(at(0));
  reporter.report(at(0));
  reporter.report(at(0.001));
  expect(send).toHaveBeenCalledTimes(1);

  reporter.report(at(0.5));
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.lastCall![0]).toMatchObject({ type: "move" });
});

test("앉으면 자리를 한 번 보내고, 일어나면 제자리여도 보낸다", () => {
  const send = vi.fn();
  const reporter = createReporter(send);
  reporter.report(at(0));
  reporter.report(at(0, 7));
  reporter.report(at(0.2, 7));
  expect(send.mock.calls.map(([message]) => message.type)).toEqual(["move", "sit"]);
  expect(send).toHaveBeenLastCalledWith({ type: "sit", seat: 7 });

  reporter.report(at(0.2));
  expect(send.mock.lastCall![0].type).toBe("move");
});

test("서버가 이미 아는 모습은 보내지 않고, 다시 연결하면 처음부터 알린다", () => {
  const send = vi.fn();
  const reporter = createReporter(send);
  reporter.reset(at(3));
  reporter.report(at(3));
  expect(send).not.toHaveBeenCalled();

  reporter.reset();
  reporter.report(at(3));
  expect(send).toHaveBeenCalledTimes(1);
});
