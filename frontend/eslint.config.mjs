import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // 정적 내보내기에는 기본 이미지 최적화가 없다. 사진은 크기별 파일과 srcset 을 쓴다(ADR-0001).
    rules: { "@next/next/no-img-element": "off" },
  },
  {
    // 객차 엔진만 Three.js 를 쓴다(ARCHITECTURE 3.2).
    files: ["**/*.{ts,tsx}"],
    ignores: ["car/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ regex: "^three(/|$)", message: "Three.js 는 객차 엔진(car/)에서만 쓴다." }],
      }],
    },
  },
  {
    // 객차 엔진은 화면을 모른다(ARCHITECTURE 3.2).
    files: ["car/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { regex: "^(react|react-dom|next)(/|$)", message: "객차 엔진(car/)은 React 와 Next.js 를 쓰지 않는다." },
          { regex: "^(@|\\.\\.(/\\.\\.)*)/app(/|$)", message: "객차 엔진(car/)은 화면(app/)을 참조하지 않는다." },
        ],
      }],
    },
  },
  globalIgnores([".next/**", "out/**", "next-env.d.ts", "reference/**"]),
]);
