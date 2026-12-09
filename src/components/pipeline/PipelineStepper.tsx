"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Fragment } from "react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import type { AgentName } from "@/schemas";
import { cn } from "@/lib/utils";

const STAGES: ReadonlyArray<{ agent: AgentName; label: string }> = [
  { agent: "SENTINEL", label: "Sentinel" },
  { agent: "QUARTERMASTER", label: "Quarter" },
  { agent: "PATHFINDER", label: "Pathfind" },
  { agent: "DISPATCHER", label: "Dispatch" },
];

export function PipelineStepper() {
  const { state } = useSwarm();
  const reduced = useReducedMotion();

  const statusText = state.running
    ? "Running"
    : state.floodActive
      ? "Staged"
      : "Standby";

  return (
    <section aria-label="Swarm pipeline progress">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
          Agent Pipeline
        </h2>
        <span className="text-[11px] font-medium text-[#8B94A5]">
          {statusText}
        </span>
      </div>

      <ol
        aria-label="Agent pipeline"
        className="grid grid-cols-[auto_1fr_auto_1fr_auto_1fr_auto] items-center"
      >
        {STAGES.map((stage, idx) => {
          const status = state.pipeline[stage.agent];
          const isRunning = status === "RUNNING";
          const isDone = status === "DONE";
          const isFallback = status === "FALLBACK";
          const lineComplete = isDone || isFallback;

          return (
            <Fragment key={stage.agent}>
              <li
                aria-current={isRunning ? "step" : undefined}
                className="flex flex-col items-center gap-1.5"
              >
                <div className="relative flex h-4 w-4 items-center justify-center">
                  {isRunning && !reduced ? (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border border-[#F4F6F8]"
                      animate={{ scale: [1, 1.8, 1], opacity: [0.7, 0, 0.7] }}
                      transition={{
                        duration: 1.2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                  ) : null}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2.5 w-2.5 rounded-full border transition-all duration-200",
                      isDone &&
                        "border-[var(--safe)] bg-[var(--safe)] shadow-[0_0_8px_rgba(48,164,108,0.5)]",
                      isFallback &&
                        "border-[var(--warn)] bg-[var(--warn)] shadow-[0_0_8px_rgba(229,169,60,0.5)]",
                      isRunning &&
                        "border-[#F4F6F8] bg-[#F4F6F8] shadow-[0_0_8px_rgba(248,250,252,0.65)]",
                      status === "IDLE" &&
                        "border-white/20 bg-[#13161D]"
                    )}
                  />
                </div>
                <span
                  className={cn(
                    "font-sans text-[11px] font-medium",
                    status === "IDLE" ? "text-[#8B94A5]" : "text-[#E6EAF0]"
                  )}
                >
                  {stage.label}
                </span>
              </li>

              {idx < STAGES.length - 1 ? (
                <li
                  aria-hidden="true"
                  className="relative mx-1.5 mb-5 h-[1px] w-full list-none overflow-hidden bg-white/[0.08]"
                >
                  <motion.div
                    className={cn(
                      "h-full w-full origin-left",
                      isFallback ? "bg-[var(--warn)]" : "bg-[var(--safe)]"
                    )}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: lineComplete ? 1 : 0 }}
                    transition={{
                      duration: reduced ? 0 : 0.35,
                      ease: "easeOut",
                    }}
                  />
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}
