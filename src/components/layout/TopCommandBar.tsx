"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Loader2, Plus, RotateCcw, Waves } from "lucide-react";
import { SCENARIO_PRESETS } from "@/lib/scenarios";
import { useSwarm, type UserRole } from "@/components/providers/SwarmProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/CountUp";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";

export interface TopCommandBarProps {
  onOpenOnboard: () => void;
}

const ROLE_OPTIONS: ReadonlyArray<{ value: UserRole; label: string }> = [
  { value: "COMMAND", label: "Command" },
  { value: "DRIVER", label: "Driver" },
];

export function TopCommandBar({ onOpenOnboard }: TopCommandBarProps) {
  const { state, setRole, setHighContrast, runSwarm, resetSwarm, selectScenario } =
    useSwarm();
  const reduced = useReducedMotion();

  const activeDispatch =
    state.dispatches.find((d) => d.id === state.selectedDispatchId) ??
    state.dispatches[0] ??
    null;

  const timeSavedMin = activeDispatch ? activeDispatch.plan.timeSavedMin : 0;
  const activeRelays = state.dispatches.filter(
    (d) =>
      d.status === "PENDING_APPROVAL" ||
      d.status === "APPROVED" ||
      d.status === "EN_ROUTE"
  ).length;

  const stockLocked =
    state.reservations.length > 0
      ? state.reservations.reduce(
          (sum, r) => sum + r.items.reduce((s, i) => s + i.quantity, 0),
          0
        )
      : activeDispatch
        ? activeDispatch.manifest.reduce((s, m) => s + m.quantity, 0)
        : 0;

  const handleScenarioChange = (scenarioId: string) => {
    selectScenario(scenarioId);
    const preset = SCENARIO_PRESETS.find((p) => p.id === scenarioId);
    if (preset && !state.running) {
      void runSwarm({
        shelterId: preset.shelterId,
        needs: preset.needs,
      });
    }
  };

  return (
    <motion.header
      aria-label="RelayGrid command bar"
      initial={false}
      animate={
        state.floodFlashCount > 0 && state.floodActive && !reduced
          ? {
              borderBottomColor: [
                "#E5484D",
                "#1F242E",
                "#E5484D",
                "#1F242E",
                "#E5484D",
              ],
              boxShadow: [
                "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 0 0 0 rgba(229,72,77,0)",
                "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 1px 14px 0 rgba(229,72,77,0.45)",
                "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 0 0 0 rgba(229,72,77,0)",
                "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 1px 14px 0 rgba(229,72,77,0.45)",
                "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 1px 0 0 rgba(229,72,77,0.35)",
              ],
            }
          : {
              borderBottomColor: state.floodActive ? "#E5484D" : "#1F242E",
              boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06)",
            }
      }
      transition={{ duration: 0.9, ease: "easeInOut" }}
      className="panel-highlight flex h-[56px] w-full items-center justify-between gap-2 overflow-x-hidden border-b bg-[var(--panel)] px-2.5 sm:gap-3 sm:px-3.5"
    >
      {/* Left: Brand & Live Status */}
      <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1.5"
              y="1.5"
              width="5"
              height="5"
              rx="1"
              stroke="#F3F5F8"
              strokeWidth="1.5"
            />
            <rect
              x="11.5"
              y="1.5"
              width="5"
              height="5"
              rx="1"
              stroke="#F3F5F8"
              strokeWidth="1.5"
            />
            <rect
              x="1.5"
              y="11.5"
              width="5"
              height="5"
              rx="1"
              stroke="#F3F5F8"
              strokeWidth="1.5"
            />
            <rect
              x="11.5"
              y="11.5"
              width="5"
              height="5"
              rx="1"
              fill="#F3F5F8"
            />
            <path
              d="M6.5 4H11.5M4 6.5V11.5M14 6.5V11.5M6.5 14H11.5"
              stroke="#8A94A6"
              strokeWidth="1.2"
            />
          </svg>
          <h1 className="text-sm font-bold tracking-[0.06em] text-[var(--text)]">
            RELAYGRID
          </h1>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 sm:inline-flex">
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            {!reduced ? (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--safe)] opacity-75" />
            ) : null}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--safe)]" />
          </span>
          <span className="mono whitespace-nowrap text-[10px] tracking-[0.08em] text-[var(--text)]">
            HYDERABAD · LIVE
          </span>
        </div>

        {state.degraded ? (
          <Badge tone="warn" className="hidden shrink-0 whitespace-nowrap md:inline-flex">
            FALLBACK MODE
          </Badge>
        ) : null}
      </div>

      {/* Center: Impact KPI Strip */}
      <div
        aria-label="Impact KPI strip"
        className="hidden shrink-0 items-center divide-x divide-[var(--border)] rounded-md border border-[var(--border)] bg-[var(--canvas)] px-1 py-1 lg:flex"
      >
        <div className="flex shrink-0 flex-col whitespace-nowrap px-3">
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#7D8799]">
            TIME SAVED vs CENTRAL
          </span>
          <CountUp
            value={timeSavedMin}
            suffix="m"
            className="mono text-[15px] font-semibold leading-tight tracking-tight text-[#30A46C]"
          />
        </div>
        <div className="flex shrink-0 flex-col whitespace-nowrap px-3">
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#7D8799]">
            ACTIVE RELAYS
          </span>
          <CountUp
            value={activeRelays}
            className="mono text-[15px] font-semibold leading-tight tracking-tight text-[#F3F5F8]"
          />
        </div>
        <div className="flex shrink-0 flex-col whitespace-nowrap px-3">
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#7D8799]">
            CIVIC STOCK LOCKED
          </span>
          <CountUp
            value={stockLocked}
            suffix=" u"
            className="mono text-[15px] font-semibold leading-tight tracking-tight text-[#F3F5F8]"
          />
        </div>
      </div>

      {/* Right: Controls */}
      <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap sm:gap-2">
        {state.role === "COMMAND" ? (
          <>
            <select
              aria-label="Select Hyderabad disaster scenario"
              title="Select and run scenario preset"
              value={state.selectedScenarioId}
              disabled={state.running}
              onChange={(e) => handleScenarioChange(e.target.value)}
              className="hidden min-h-[36px] shrink-0 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2 py-1 text-xs text-[var(--text)] hover:border-[var(--border-hover)] disabled:opacity-45 md:block cursor-pointer"
            >
              {SCENARIO_PRESETS.map((preset) => (
                <option
                  key={preset.id}
                  value={preset.id}
                  className="bg-[#11141A] text-[#F3F5F8]"
                >
                  {preset.label}
                </option>
              ))}
            </select>

            <Button
              variant="danger"
              size="md"
              disabled={state.running}
              onClick={() => void runSwarm()}
              aria-label="Trigger Flash Flood simulation"
              title="Simulate Musi River flash flood and execute 4-agent swarm"
              className="shrink-0 whitespace-nowrap px-2.5 sm:px-3.5"
            >
              {state.running ? (
                <Loader2
                  className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--hazard)]"
                  strokeWidth={1.75}
                />
              ) : (
                <Waves
                  className="h-3.5 w-3.5 shrink-0 text-[var(--hazard)]"
                  strokeWidth={1.5}
                />
              )}
              <span className="sm:hidden">
                {state.running ? "..." : "Flood"}
              </span>
              <span className="hidden sm:inline">
                {state.running ? "Running..." : "Trigger Flash Flood"}
              </span>
            </Button>

            {state.floodActive && !state.running ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void resetSwarm()}
                aria-label="Reset simulation"
                title="Clear flood simulation and reset swarm view"
                className="shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Button>
            ) : null}

            <Button
              variant="secondary"
              size="md"
              onClick={onOpenOnboard}
              aria-label="Onboard new civic supplier"
              title="Register a verified pharmacy, water depot, or wholesale supplier"
              className="shrink-0 whitespace-nowrap px-2 sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              <span className="hidden sm:inline">Supplier</span>
            </Button>
          </>
        ) : null}

        <Segmented
          options={ROLE_OPTIONS}
          value={state.role}
          onChange={setRole}
          ariaLabel="Switch operator role"
        />

        <div className="shrink-0">
          <Switch
            checked={state.highContrast}
            onChange={setHighContrast}
            label="HC"
            title="Toggle High-Contrast mode"
          />
        </div>
      </div>
    </motion.header>
  );
}
