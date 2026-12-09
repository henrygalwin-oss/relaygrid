import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "safe" | "warn" | "hazard" | "outline";

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[#171B24] text-[var(--muted)] border border-[var(--border)]",
  safe: "bg-[rgba(48,164,108,0.12)] text-[var(--safe)] border border-[rgba(48,164,108,0.38)]",
  warn: "bg-[rgba(229,169,60,0.12)] text-[var(--warn)] border border-[rgba(229,169,60,0.38)]",
  hazard:
    "bg-[rgba(229,72,77,0.14)] text-[var(--hazard)] border border-[rgba(229,72,77,0.45)]",
  outline:
    "bg-transparent text-[var(--text)] border border-[var(--border-hover)]",
};

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "mono inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
