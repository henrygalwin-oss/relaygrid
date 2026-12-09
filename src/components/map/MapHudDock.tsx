"use client";

import { useSwarm, type MapLayers } from "@/components/providers/SwarmProvider";
import { cn } from "@/lib/utils";

const LAYER_TOGGLES: ReadonlyArray<{
  key: keyof MapLayers;
  label: string;
  dotColor: string;
}> = [
  { key: "flood", label: "Flood", dotColor: "#E5484D" },
  { key: "pharmacies", label: "Pharmacies", dotColor: "#F3F5F8" },
  { key: "water", label: "Water", dotColor: "#30A46C" },
  { key: "relays", label: "Relays", dotColor: "#E5A93C" },
];

export function MapHudDock() {
  const { state, toggleLayer } = useSwarm();

  const tempC = state.hazard?.tempC ?? state.weather?.tempC ?? 27;
  const rainMm = state.hazard?.rainfallMmHr ?? state.weather?.rainfallMmHr ?? 2.4;
  const windKmh = state.hazard?.windKmh ?? state.weather?.windKmh ?? 14;
  const sourceTag =
    state.hazard?.source === "SIMULATION"
      ? "SIM"
      : state.weather?.source === "OPEN_METEO"
        ? "OPEN-METEO"
        : "FALLBACK";

  return (
    <div
      role="region"
      aria-label="Map layer controls and weather telemetry"
      className="rg-hud-dock panel-highlight pointer-events-auto absolute bottom-3 left-1/2 z-[1000] flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-3 overflow-x-auto whitespace-nowrap rounded-md border border-[var(--border)] bg-[#11141A]/85 px-3 py-2 backdrop-blur-md"
    >
      {/* Subtle text layer toggles */}
      <div className="flex items-center gap-3">
        {LAYER_TOGGLES.map((chip) => {
          const active = state.layers[chip.key];
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={active}
              onClick={() => toggleLayer(chip.key)}
              className={cn(
                "inline-flex items-center gap-1.5 text-[11px] font-medium transition-opacity cursor-pointer",
                active
                  ? "text-[var(--text)] opacity-100"
                  : "text-[var(--muted)] opacity-45 hover:opacity-80"
              )}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: chip.dotColor }}
              />
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>

      <span
        aria-hidden="true"
        className="h-3.5 w-[1px] shrink-0 bg-[var(--border)]"
      />

      {/* Compact weather telemetry */}
      <div className="mono flex items-center gap-2 text-[11px] text-[var(--muted)]">
        <span className="text-[var(--text)]">{tempC.toFixed(1)}°C</span>
        <span aria-hidden="true">·</span>
        <span
          className={
            rainMm >= 30 ? "font-medium text-[var(--hazard)]" : "text-[var(--text)]"
          }
        >
          {rainMm.toFixed(rainMm >= 10 ? 0 : 1)} mm/hr
        </span>
        <span aria-hidden="true">·</span>
        <span className="text-[var(--text)]">{windKmh.toFixed(0)} km/h</span>
        <span
          className={cn(
            "ml-1 text-[9px] uppercase tracking-[0.08em]",
            sourceTag === "SIM" ? "text-[var(--hazard)]" : "text-[var(--muted)]"
          )}
        >
          {sourceTag}
        </span>
      </div>
    </div>
  );
}
