"use client";

import { Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { parseCommanderPrompt } from "@/lib/scenarios";

export function CommanderInput() {
  const { state, runSwarm } = useSwarm();
  const [command, setCommand] = useState("");

  const isDisabled = state.running || state.role === "DRIVER";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed || isDisabled) return;

    const parsed = parseCommanderPrompt(trimmed, state.selectedShelterId);
    setCommand("");
    void runSwarm({
      shelterId: parsed.shelterId,
      needs: parsed.needs,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Commander natural language input"
    >
      <div className="flex items-center gap-1.5 rounded-md border border-[#1F242E] bg-[#090B0E] px-2.5 py-1.5 focus-within:border-[var(--border-hover)]">
        <input
          type="text"
          value={command}
          disabled={isDisabled}
          onChange={(e) => setCommand(e.target.value)}
          aria-label="Natural language relief command"
          placeholder="e.g. Send 400L water & 30 med kits to Amberpet..."
          className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isDisabled || command.trim().length === 0}
          aria-label="Execute commander directive"
          title="Parse directive and run swarm"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--action)] text-[var(--action-text)] transition-opacity hover:opacity-90 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
        >
          <Send className="h-3 w-3" strokeWidth={2} />
        </button>
      </div>
    </form>
  );
}
