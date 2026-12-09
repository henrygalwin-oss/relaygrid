"use client";

import { Dialog } from "@/components/ui/Dialog";

export interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: ReadonlyArray<{ key: string; action: string }> = [
  { key: "F", action: "Trigger Flash Flood simulation (asks confirmation)" },
  { key: "O", action: "Open Onboard Supplier dialog" },
  { key: "A", action: "Approve active pending dispatch" },
  { key: "H", action: "Toggle AAA High-Contrast mode" },
  { key: "1 / 2", action: "Switch between Command (1) and Driver (2) roles" },
  { key: "?", action: "Open or close this keyboard shortcuts guide" },
  { key: "Esc", action: "Close active modal dialog" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Keyboard Shortcuts"
      subtitle="Shortcuts are disabled while typing inside text fields."
    >
      <dl className="divide-y divide-[var(--border)]">
        {SHORTCUTS.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-4 py-2"
          >
            <dt className="text-xs text-[var(--text)]">{item.action}</dt>
            <dd>
              <kbd className="mono rounded-md border border-[var(--border-hover)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text)]">
                {item.key}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
