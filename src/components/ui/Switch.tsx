"use client";

import { cn } from "@/lib/utils";

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  title?: string;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  title,
  className,
}: SwitchProps) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      aria-label={label}
      title={title ?? label}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex items-center gap-2 rounded-md border px-2 py-1 min-h-[30px] text-[11px] transition-colors cursor-pointer",
        checked
          ? "border-[var(--border-hover)] bg-white/[0.07] text-[var(--text)]"
          : "border-[var(--border)] bg-transparent text-[var(--muted)] hover:border-[var(--border-hover)] hover:text-[var(--text)]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-3.5 w-6 items-center rounded-sm border transition-colors",
          checked
            ? "border-[var(--action)] bg-[var(--action)]"
            : "border-[var(--border-hover)] bg-[var(--canvas)]"
        )}
      >
        <span
          className={cn(
            "inline-block h-2.5 w-2.5 rounded-[2px] transition-transform",
            checked
              ? "translate-x-[11px] bg-[var(--action-text)]"
              : "translate-x-[1px] bg-[var(--muted)]"
          )}
        />
      </span>
      <span className="mono text-[10px] uppercase tracking-[0.06em]">
        {label}
      </span>
    </button>
  );
}
