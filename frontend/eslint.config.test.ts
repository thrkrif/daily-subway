// @vitest-environment node
import { ESLint } from "eslint";
import { expect, test } from "vitest";

const eslint = new ESLint();

async function restrictedImports(filePath: string, source: string) {
  const [result] = await eslint.lintText(`import * as x from "${source}";\nexport default x;\n`, { filePath });
  return result.messages.filter((m) => m.ruleId === "no-restricted-imports").length;
}

test.each(["react", "react/jsx-runtime", "react-dom/client", "next", "next/navigation", "@/app/page", "../app/page"])(
  "객차 엔진이 %s 를 import 하면 린트가 막는다",
  async (source) => {
    expect(await restrictedImports("car/sample.ts", source)).toBe(1);
  },
);

test("객차 엔진은 Three.js 를 쓸 수 있다", async () => {
  expect(await restrictedImports("car/sample.ts", "three")).toBe(0);
});

test("화면은 React 를 쓸 수 있고 Three.js 는 쓸 수 없다", async () => {
  expect(await restrictedImports("app/sample.tsx", "react")).toBe(0);
  expect(await restrictedImports("app/sample.tsx", "three")).toBe(1);
});
