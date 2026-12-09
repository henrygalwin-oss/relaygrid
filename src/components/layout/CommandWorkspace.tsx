"use client";

import { Activity, FileSpreadsheet, Map as MapIcon } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { DriverView } from "@/components/driver/DriverView";
import { DispatchInspector } from "@/components/inspector/DispatchInspector";
import { LeftRail } from "@/components/layout/LeftRail";
import { TopCommandBar } from "@/components/layout/TopCommandBar";
import { TacticalMap } from "@/components/map/TacticalMap";
import { OnboardSupplierModal } from "@/components/modals/OnboardSupplierModal";
import { ShortcutsModal } from "@/components/modals/ShortcutsModal";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { cn } from "@/lib/utils";

type MobileTab = "FEED" | "MAP" | "DISPATCH";

const SS_MOBILE_TAB = "relaygrid.mobileTab";
const tabListeners = new Set<() => void>();

function subscribeMobileTab(listener: () => void): () => void {
  tabListeners.add(listener);
  return () => {
    tabListeners.delete(listener);
  };
}

function getMobileTabSnapshot(): MobileTab {
  try {
    const saved = window.sessionStorage.getItem(SS_MOBILE_TAB);
    if (saved === "FEED" || saved === "MAP" || saved === "DISPATCH") {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return "MAP";
}

function getMobileTabServerSnapshot(): MobileTab {
  return "MAP";
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function CommandWorkspace() {
  const { state, setRole, setHighContrast, runSwarm, approveDispatch } =
    useSwarm();
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const mobileTab = useSyncExternalStore(
    subscribeMobileTab,
    getMobileTabSnapshot,
    getMobileTabServerSnapshot
  );

  const handleSelectMobileTab = (tab: MobileTab) => {
    try {
      window.sessionStorage.setItem(SS_MOBILE_TAB, tab);
    } catch {
      // Ignore
    }
    for (const listener of tabListeners) {
      listener();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const key = e.key;
      if (key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (key === "1") {
        e.preventDefault();
        setRole("COMMAND");
        return;
      }
      if (key === "2") {
        e.preventDefault();
        setRole("DRIVER");
        return;
      }
      if (key.toLowerCase() === "h") {
        e.preventDefault();
        setHighContrast(!state.highContrast);
        return;
      }
      if (state.role !== "COMMAND") return;

      if (key.toLowerCase() === "o") {
        e.preventDefault();
        setOnboardOpen(true);
        return;
      }
      if (key.toLowerCase() === "f" && !state.running) {
        e.preventDefault();
        if (window.confirm("Trigger Musi River flash flood simulation?")) {
          void runSwarm();
        }
        return;
      }
      if (key.toLowerCase() === "a") {
        const pending = state.dispatches.find(
          (d) => d.status === "PENDING_APPROVAL"
        );
        if (pending) {
          e.preventDefault();
          void approveDispatch(pending.id, "APPROVE");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    state.role,
    state.highContrast,
    state.running,
    state.dispatches,
    setRole,
    setHighContrast,
    runSwarm,
    approveDispatch,
  ]);

  return (
    <div className="grid h-screen w-screen grid-rows-[56px_1fr] overflow-hidden bg-[var(--canvas)] text-[var(--text)]">
      <a href="#tactical-map" className="skip-link">
        Skip to map
      </a>

      {/* Visually-hidden live status announcer for screen readers */}
      <div role="status" aria-live="polite" className="sr-only">
        {state.announcement}
      </div>

      <TopCommandBar onOpenOnboard={() => setOnboardOpen(true)} />

      {state.role === "DRIVER" ? (
        <DriverView />
      ) : (
        <div className="relative grid min-h-0 grid-rows-[1fr_48px] lg:grid-cols-[290px_1fr_330px] lg:grid-rows-1 xl:grid-cols-[310px_1fr_350px]">
          {/* Left Rail */}
          <div
            className={cn(
              "min-h-0 lg:block",
              mobileTab === "FEED" ? "block" : "hidden"
            )}
          >
            <LeftRail />
          </div>

          {/* Center Tactical Map */}
          <main
            aria-label="Tactical map workspace"
            className={cn(
              "relative min-h-0 min-w-0 lg:block",
              mobileTab === "MAP" ? "block" : "hidden"
            )}
          >
            <TacticalMap />
          </main>

          {/* Right Dispatch Inspector */}
          <div
            className={cn(
              "min-h-0 lg:block",
              mobileTab === "DISPATCH" ? "block" : "hidden"
            )}
          >
            <DispatchInspector />
          </div>

          {/* Explicit Persistent Segmented Switcher below lg (1024px) */}
          <nav
            aria-label="Workspace panels"
            className="flex h-[48px] items-center justify-center border-t border-white/[0.08] bg-[#0C0E12] px-3 lg:hidden"
          >
            <div
              role="tablist"
              aria-label="Mobile workspace view"
              className="grid w-full max-w-md grid-cols-3 rounded-md border border-white/[0.08] bg-[#13161D] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "FEED"}
                onClick={() => handleSelectMobileTab("FEED")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[4px] py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mobileTab === "FEED"
                    ? "bg-[var(--action)] text-[var(--action-text)]"
                    : "text-[#8B94A5] hover:text-[#E6EAF0]"
                )}
              >
                <Activity className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Feed</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "MAP"}
                onClick={() => handleSelectMobileTab("MAP")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[4px] py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mobileTab === "MAP"
                    ? "bg-[var(--action)] text-[var(--action-text)]"
                    : "text-[#8B94A5] hover:text-[#E6EAF0]"
                )}
              >
                <MapIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Map</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "DISPATCH"}
                onClick={() => handleSelectMobileTab("DISPATCH")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[4px] py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mobileTab === "DISPATCH"
                    ? "bg-[var(--action)] text-[var(--action-text)]"
                    : "text-[#8B94A5] hover:text-[#E6EAF0]"
                )}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Dispatch</span>
              </button>
            </div>
          </nav>
        </div>
      )}

      <OnboardSupplierModal
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
      />
      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}
