"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Compass, Ship, Truck } from "lucide-react";
import type { RelayPlan, Vehicle, VehicleClass } from "@/schemas";

export interface RelayBreakdownProps {
  plan: RelayPlan;
  vehicles: readonly Vehicle[];
}

function VehicleIcon({ vehicleClass }: { vehicleClass: VehicleClass }) {
  if (vehicleClass === "BOAT") {
    return <Ship className="h-3.5 w-3.5 text-[var(--warn)]" strokeWidth={1.5} />;
  }
  if (vehicleClass === "HIGH_CLEARANCE") {
    return (
      <Compass className="h-3.5 w-3.5 text-[var(--warn)]" strokeWidth={1.5} />
    );
  }
  return <Truck className="h-3.5 w-3.5 text-[var(--safe)]" strokeWidth={1.5} />;
}

export function RelayBreakdown({ plan, vehicles }: RelayBreakdownProps) {
  const reduced = useReducedMotion();
  const ratio =
    plan.centralBaselineEtaMin > 0
      ? Math.min(1, plan.totalEtaMin / plan.centralBaselineEtaMin)
      : 0.5;

  return (
    <section
      aria-label="Route plan breakdown"
      className="hc-card rounded-md border border-white/[0.08] bg-[#13161D] p-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
          Route Plan
        </h3>
        <span className="text-[11px] text-[#8B94A5]">
          {plan.legs.length} {plan.legs.length > 1 ? "legs" : "leg"}
        </span>
      </div>

      <div className="space-y-3">
        {plan.legs.map((leg, idx) => {
          const matchedVehicle = vehicles.find(
            (v) => v.class === leg.vehicleClass
          );
          return (
            <div key={leg.legIndex} className="space-y-2.5">
              <div className="hc-card rounded-md border border-white/[0.08] bg-[#0C0E12] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <VehicleIcon vehicleClass={leg.vehicleClass} />
                    <span className="truncate font-sans text-xs font-semibold text-[#F4F6F8]">
                      Leg {leg.legIndex} ·{" "}
                      {matchedVehicle?.callsign ?? leg.vehicleClass}
                    </span>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium ${
                      leg.crossesHazard
                        ? "text-[var(--warn)]"
                        : "text-[var(--safe)]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        leg.crossesHazard
                          ? "bg-[var(--warn)]"
                          : "bg-[var(--safe)]"
                      }`}
                    />
                    {leg.crossesHazard ? "Flood Insertion" : "Safe Corridor"}
                  </span>
                </div>

                <p className="mt-1.5 font-sans text-[12.5px] leading-[1.45] text-[#E6EAF0]">
                  {leg.label}
                </p>

                <div className="mt-2 flex flex-col gap-0.5 border-t border-white/[0.06] pt-2">
                  <span className="mono whitespace-nowrap text-[11px] font-medium text-[#E6EAF0]">
                    {leg.distanceKm.toFixed(2)} km · {leg.etaMin.toFixed(1)} min
                  </span>
                  <span className="mono whitespace-nowrap text-[10px] text-[#8B94A5]">
                    {leg.from.lat.toFixed(4)}, {leg.from.lng.toFixed(4)} →{" "}
                    {leg.to.lat.toFixed(4)}, {leg.to.lng.toFixed(4)}
                  </span>
                </div>
              </div>

              {idx === 0 && plan.handoffPoint ? (
                <div className="flex items-center justify-between rounded-md border border-[rgba(229,169,60,0.3)] bg-[rgba(229,169,60,0.06)] px-3 py-2">
                  <span className="font-sans text-[11px] font-semibold text-[var(--warn)]">
                    Dry Handoff Point
                  </span>
                  <span className="mono whitespace-nowrap text-[10px] text-[#E6EAF0]">
                    {plan.handoffPoint.lat.toFixed(4)},{" "}
                    {plan.handoffPoint.lng.toFixed(4)}
                  </span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* ETA comparison bar */}
      <div className="mt-4 border-t border-white/[0.08] pt-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="whitespace-nowrap text-[#8B94A5]">
            RelayGrid{" "}
            <strong className="mono text-[#F4F6F8]">
              {plan.totalEtaMin.toFixed(1)}m
            </strong>{" "}
            vs Central{" "}
            <strong className="mono text-[#F4F6F8]">
              {plan.centralBaselineEtaMin.toFixed(0)}m
            </strong>
          </span>
          <span className="mono whitespace-nowrap font-semibold text-[var(--safe)]">
            Saved {plan.timeSavedMin.toFixed(0)}m
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: ratio }}
            transition={{ duration: reduced ? 0 : 0.7, ease: "easeOut" }}
            className="h-full origin-left rounded-full bg-[var(--safe)]"
          />
        </div>
      </div>
    </section>
  );
}
