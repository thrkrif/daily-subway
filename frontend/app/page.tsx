import type { Metadata } from "next";
import { Board } from "./_board/Board";

export const metadata: Metadata = { title: "오늘의 지하철: 2호선" };

export default function HomePage() {
  return <Board />;
}
