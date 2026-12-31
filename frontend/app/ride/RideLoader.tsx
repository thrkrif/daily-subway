"use client";

import dynamic from "next/dynamic";
import { Arriving } from "./Arriving";
import { loadRide } from "./loadRide";

/** 객차는 브라우저에서만 그린다. */
export const RideLoader = dynamic(loadRide, { ssr: false, loading: () => <main><Arriving /></main> });
