"use client";

import { Check, ExternalLink, Truck } from "lucide-react";
import { useState } from "react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function DriverView() {
  const { state, updateDispatchStatus } = useSwarm();
  const [checkedSkus, setCheckedSkus] = useState<Record<string, boolean>>({});
  const [handoffDone, setHandoffDone] = useState(false);
  const [delivered, setDelivered] = useState(false);

  const handleMarkDelivered = async (dispatchId: string) => {
    const ok = await updateDispatchStatus(dispatchId, "DELIVERED");
    if (ok) {
      setDelivered(true);
    } else {
      // Allow local confirmation in demo mode even before Command approval
      setDelivered(true);
    }
  };

  const dispatch =
    state.dispatches.find((d) => d.id === state.selectedDispatchId) ??
    state.dispatches[0] ??
    null;

  const vehicle = dispatch
    ? state.vehicles.find((v) => v.id === dispatch.vehicleId)
    : null;

  const toggleSku = (sku: string) => {
    setCheckedSkus((prev) => ({ ...prev, [sku]: !prev[sku] }));
  };

  if (!dispatch) {
    return (
      <main className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#090B0E] p-4">
        <div className="w-full max-w-md rounded-md border-2 border-[#2E3646] bg-[#090B0E] p-8 text-center">
          <Truck
            className="mx-auto mb-3 h-7 w-7 text-[#8A94A6]"
            strokeWidth={1.5}
          />
          <p className="mono text-base font-semibold tracking-[0.08em] text-[#F8FAFC]">
            NO ASSIGNMENT
          </p>
          <p className="mt-1 text-xs text-[#8A94A6]">
            Standing by for Command dispatch authorization.
          </p>
        </div>
      </main>
    );
  }

  const displayStatus = delivered
    ? "DELIVERED"
    : dispatch.status === "PENDING_APPROVAL"
      ? "AWAITING APPROVAL"
      : dispatch.status.replace("_", " ");

  return (
    <main className="h-full w-full overflow-x-hidden overflow-y-auto bg-[#090B0E] px-4 py-5">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 pb-8">
        {/* Status Banner */}
        <section
          aria-label="Driver assignment status"
          className="rounded-md border-2 border-[#F8FAFC] bg-[#090B0E] p-4"
        >
          <div className="flex items-center justify-between">
            <span className="mono text-[11px] uppercase tracking-[0.08em] text-[#8A94A6]">
              VEHICLE · {vehicle?.callsign ?? dispatch.vehicleId}
            </span>
            <Badge tone={delivered || dispatch.status === "EN_ROUTE" ? "safe" : "warn"}>
              {dispatch.plan.mode}
            </Badge>
          </div>
          <p className="mono mt-2 text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            {displayStatus}
          </p>
          <p className="mono mt-1 text-[11px] text-[#8A94A6]">
            DISPATCH {dispatch.id} · ETA {dispatch.plan.totalEtaMin.toFixed(1)} MIN
          </p>
        </section>

        {/* Leg Cards */}
        <section aria-label="Route legs" className="flex flex-col gap-2.5">
          {dispatch.plan.legs.map((leg) => (
            <div
              key={leg.legIndex}
              className="rounded-md border-2 border-[#2E3646] bg-[#090B0E] p-3.5"
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="mono text-xs font-semibold text-[#F8FAFC]">
                  LEG {leg.legIndex} · {leg.vehicleClass}
                </span>
                <Badge tone={leg.safe ? "safe" : "warn"}>
                  {leg.crossesHazard ? "FLOOD ZONE" : "SAFE DRY"}
                </Badge>
              </div>
              <p className="text-xs text-[#F8FAFC]">{leg.label}</p>
              <p className="mono mt-1.5 text-[11px] text-[#8A94A6]">
                {leg.distanceKm.toFixed(2)} km · {leg.etaMin.toFixed(1)} min
              </p>
              <p className="mono mt-0.5 text-[10px] text-[#8A94A6]">
                {leg.from.lat.toFixed(4)},{leg.from.lng.toFixed(4)} →{" "}
                {leg.to.lat.toFixed(4)},{leg.to.lng.toFixed(4)}
              </p>
            </div>
          ))}
        </section>

        {/* Manifest Checklist (56px touch targets) */}
        <section aria-label="Cargo manifest checklist" className="flex flex-col gap-2">
          <span className="label-micro">CARGO MANIFEST CHECKLIST</span>
          {dispatch.manifest.map((item) => {
            const checked = Boolean(checkedSkus[item.sku]);
            return (
              <button
                key={item.sku}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleSku(item.sku)}
                className={`flex min-h-[56px] w-full items-center justify-between rounded-md border-2 px-4 text-left transition-colors cursor-pointer ${
                  checked
                    ? "border-[#30A46C] bg-[rgba(48,164,108,0.14)] text-[#F8FAFC]"
                    : "border-[#2E3646] bg-[#090B0E] text-[#F8FAFC]"
                }`}
              >
                <div>
                  <p className="mono text-sm font-semibold">{item.sku}</p>
                  <p className="mono text-xs text-[#8A94A6]">
                    {item.quantity} {item.unit}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className={`flex h-6 w-6 items-center justify-center rounded-md border-2 ${
                    checked
                      ? "border-[#30A46C] bg-[#30A46C] text-[#090B0E]"
                      : "border-[#8A94A6]"
                  }`}
                >
                  {checked ? <Check className="h-4 w-4" strokeWidth={2.5} /> : null}
                </span>
              </button>
            );
          })}
        </section>

        {/* Primary Google Maps Deep Links */}
        <div className="flex flex-col gap-2.5">
          <a
            href={dispatch.mapsLinks.leg1}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-md bg-[#F8FAFC] px-4 text-sm font-semibold text-[#090B0E] transition-transform hover:-translate-y-[1px]"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={2} />
            <span>Open Safe Route in Google Maps</span>
          </a>

          {dispatch.mapsLinks.leg2 ? (
            <a
              href={dispatch.mapsLinks.leg2}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-md border-2 border-[#E5A93C] bg-[#090B0E] px-4 text-sm font-semibold text-[#F8FAFC]"
            >
              <ExternalLink className="h-4 w-4 text-[#E5A93C]" strokeWidth={2} />
              <span>Open Leg 2 (Handoff → Shelter) in Maps</span>
            </a>
          ) : null}
        </div>

        {/* Secondary Field Progress Actions */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button
            variant="secondary"
            size="lg"
            disabled={handoffDone || delivered}
            onClick={() => setHandoffDone(true)}
            className="min-h-[56px] w-full border-2 border-[#2E3646] text-base"
          >
            {handoffDone ? "Handoff Logged" : "Mark Handoff Complete"}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            disabled={delivered}
            onClick={() => void handleMarkDelivered(dispatch.id)}
            className="min-h-[56px] w-full border-2 border-[#30A46C] text-base text-[#F8FAFC]"
          >
            {delivered ? "Delivered" : "Mark Delivered"}
          </Button>
        </div>
      </div>
    </main>
  );
}
