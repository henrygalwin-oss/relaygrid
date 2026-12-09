"use client";

import { useState } from "react";
import { CommanderInput } from "@/components/feed/CommanderInput";
import { SupplierMesh } from "@/components/feed/SupplierMesh";
import { SwarmFeed } from "@/components/feed/SwarmFeed";
import { PipelineStepper } from "@/components/pipeline/PipelineStepper";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { cn } from "@/lib/utils";

type LeftTab = "ACTIVITY" | "SUPPLIERS";

export function LeftRail() {
  const { state } = useSwarm();
  const [activeTab, setActiveTab] = useState<LeftTab>("ACTIVITY");

  return (
    <aside
      aria-label="Swarm console"
      className="flex h-full min-h-0 flex-col border-r border-white/[0.08] bg-[#0C0E12]"
    >
      {/* Pinned Top: Agent Pipeline + Commander Input */}
      <div className="shrink-0 space-y-4 border-b border-white/[0.08] p-4">
        <PipelineStepper />
        <CommanderInput />
      </div>

      {/* Segmented 2-Tab Switcher */}
      <div className="shrink-0 px-4 pb-2 pt-3">
        <div
          role="tablist"
          aria-label="Console views"
          className="hc-card grid w-full grid-cols-2 rounded-md border border-white/[0.08] bg-[#13161D] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ACTIVITY"}
            onClick={() => setActiveTab("ACTIVITY")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-[4px] px-2.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer",
              activeTab === "ACTIVITY"
                ? "bg-white/[0.09] text-[#F4F6F8]"
                : "text-[#8B94A5] hover:text-[#E6EAF0]"
            )}
          >
            <span>Activity</span>
            <span className="mono text-[10px] text-[#8B94A5]">
              {state.events.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "SUPPLIERS"}
            onClick={() => setActiveTab("SUPPLIERS")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-[4px] px-2.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer",
              activeTab === "SUPPLIERS"
                ? "bg-white/[0.09] text-[#F4F6F8]"
                : "text-[#8B94A5] hover:text-[#E6EAF0]"
            )}
          >
            <span>Suppliers</span>
            <span className="mono text-[10px] text-[#8B94A5]">
              {state.suppliers.length}
            </span>
          </button>
        </div>
      </div>

      {/* Full-Height Active Panel */}
      {activeTab === "ACTIVITY" ? <SwarmFeed /> : <SupplierMesh />}
    </aside>
  );
}
