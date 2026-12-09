"use client";

import type { AuditLog } from "@/schemas";

export interface ReasoningCardProps {
  audit: AuditLog | null;
}

export function ReasoningCard({ audit }: ReasoningCardProps) {
  if (!audit) return null;

  return (
    <section
      aria-label="Decision audit reasoning"
      className="hc-card rounded-md border border-white/[0.08] bg-[#13161D] p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
          Decision Audit
        </h3>
        <span
          className={`text-[11px] font-medium ${
            audit.usedFallback ? "text-[#8B94A5]" : "text-[var(--safe)]"
          }`}
        >
          {audit.usedFallback ? "Deterministic" : "Gemini AI"}
        </span>
      </div>

      <ul className="space-y-2.5">
        {audit.why.map((bullet, idx) => (
          <li
            key={`${audit.id}-${idx}`}
            className="flex items-start gap-2.5 font-sans text-[12.5px] leading-relaxed text-[#E6EAF0]"
          >
            <span
              aria-hidden="true"
              className={`mt-2 h-1 w-1 shrink-0 rounded-full ${
                audit.usedFallback ? "bg-[#8B94A5]" : "bg-[var(--safe)]"
              }`}
            />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.08] pt-2.5 text-[11px] text-[#8B94A5]">
        <span>Inputs hash</span>
        <span className="mono text-[10px]">{audit.inputsHash}</span>
      </div>
    </section>
  );
}
