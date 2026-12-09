"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/Skeleton";

function MapLoadingSkeleton() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--canvas)] p-6">
      <Skeleton className="h-6 w-48" />
      <span className="mono text-[10px] uppercase tracking-[0.08em] text-[var(--muted)]">
        INITIALIZING HYDERABAD TACTICAL LAYER
      </span>
    </div>
  );
}

export const TacticalMap = dynamic(() => import("./TacticalMapClient"), {
  ssr: false,
  loading: () => <MapLoadingSkeleton />,
});
