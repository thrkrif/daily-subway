import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { RideScreen } from "./RideScreen";

test("3D 를 쓸 수 없는 브라우저에는 안내를 보여 준다", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

  render(<RideScreen />);

  expect(screen.getByRole("heading").textContent).toBe("이 브라우저에서는 지하철을 그릴 수 없어요");
  expect(screen.getByRole("link", { name: "첫 화면으로" }).getAttribute("href")).toBe("/");
});
