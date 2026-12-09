"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { cn } from "@/lib/utils";

const AGENT_LABELS: Record<string, string> = {
  SENTINEL: "Sentinel",
  QUARTERMASTER: "Quartermaster",
  PATHFINDER: "Pathfinder",
  DISPATCHER: "Dispatcher",
};

function formatTimeMs(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function SwarmFeed() {
  const { state } = useSwarm();
  const reduced = useReducedMotion();

  return (
    <section
      aria-label="Agent activity feed"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-1">
        <h2 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
          Agent Activity
        </h2>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#8B94A5]">
          <ShieldCheck
            className="h-3.5 w-3.5 text-[var(--safe)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Verified</span>
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {state.events.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-1 text-center">
            <p className="font-sans text-[13px] font-medium text-[#E6EAF0]">
              Swarm on standby
            </p>
            <p className="text-xs text-[#8B94A5]">
              Trigger a flood scenario or enter a directive above.
            </p>
          </div>
        ) : (
          <ul
            aria-live="polite"
            aria-relevant="additions"
            aria-label="Swarm execution feed"
            className="flex flex-col"
          >
            <AnimatePresence initial={false}>
              {state.events.map((evt, index) => {
                const isRunning = evt.status === "RUNNING";
                const isFallback =
                  evt.status === "FALLBACK" || evt.status === "ERROR";

                return (
                  <motion.li
                    key={evt.id}
                    initial={reduced ? { opacity: 1 } : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: reduced ? 0 : 0.2,
                      delay: reduced ? 0 : Math.min(index * 0.04, 0.16),
                    }}
                    className="border-b border-white/[0.06] py-3 last:border-b-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            isRunning && "bg-[#F4F6F8]",
                            isRunning && !reduced && "animate-pulse",
                            !isRunning && isFallback && "bg-[var(--warn)]",
                            !isRunning && !isFallback && "bg-[var(--safe)]"
                          )}
                        />
                        <span className="font-sans text-xs font-semibold text-[#F4F6F8]">
                          {AGENT_LABELS[evt.agent] ?? evt.agent}
                        </span>
                        {isFallback ? (
                          <span className="text-[11px] font-medium text-[var(--warn)]">
                            · Fallback
                          </span>
                        ) : null}
                      </div>
                      <span className="mono shrink-0 text-[10px] text-[#8B94A5]">
                        {formatTimeMs(evt.at)}
                      </span>
                    </div>

                    <p className="mt-1 line-clamp-2 pl-3.5 font-sans text-[12.5px] leading-[1.45] text-[#8B94A5]">
                      {evt.message}
                    </p>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </section>
  );
}
