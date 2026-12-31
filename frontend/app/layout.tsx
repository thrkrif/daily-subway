import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource/jetbrains-mono/500.css";
import "./tokens.css";
import "./base.css";

export const metadata: Metadata = {
  title: "오늘의 지하철",
  description:
    "매일 붐비는 출퇴근길, 반복되는 하루의 무게는 여기 털어두고 내리세요. 오늘도 당신의 하루를 응원합니다.",
  icons: { icon: "/brand/logo.svg", apple: "/brand/apple-touch-icon.png" },
};

/** 휴대폰 자판이 올라오면 채팅 입력칸이 가려지지 않게 화면을 줄인다 */
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
