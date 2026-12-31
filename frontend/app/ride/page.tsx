import type { Metadata } from "next";
import { RideLoader } from "./RideLoader";

export const metadata: Metadata = { title: "오늘의 지하철: 지하철 안" };

export default function RidePage() {
  return <RideLoader />;
}
