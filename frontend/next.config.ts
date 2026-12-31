import type { NextConfig } from "next";

// 정적 파일만 내보낸다(ADR-0001). rewrites, headers, 기본 이미지 최적화는 쓸 수 없다.
const nextConfig: NextConfig = {
  output: "export",
};

export default nextConfig;
