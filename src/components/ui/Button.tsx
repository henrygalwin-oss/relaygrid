import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--action)] text-[var(--action-text)] font-semibold border border-transparent hover:-translate-y-[1px] hover:shadow-[0_4px_14px_rgba(248,250,252,0.14)] active:translate-y-0 disabled:hover:translate-y-0",
  secondary:
    "bg-transparent text-[var(--text)] font-medium border border-[var(--border)] hover:border-[var(--border-hover)] hover:bg-white/[0.03]",
  danger:
    "bg-[rgba(229,72,77,0.12)] text-[var(--text)] font-medium border border-[var(--hazard)] hover:bg-[rgba(229,72,77,0.22)]",
  ghost:
    "bg-transparent text-[var(--muted)] font-medium border border-transparent hover:text-[var(--text)] hover:bg-white/[0.04]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[30px] px-2.5 py-1 text-xs",
  md: "min-h-[36px] px-3.5 py-1.5 text-xs",
  lg: "min-h-[56px] px-4 py-3 text-sm",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed select-none",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...rest}
    />
  );
}
