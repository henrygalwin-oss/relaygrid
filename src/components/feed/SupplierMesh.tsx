"use client";

import { Cross, Droplets, Package } from "lucide-react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { Skeleton } from "@/components/ui/Skeleton";
import type { SupplierType } from "@/schemas";

function SupplierIcon({ type }: { type: SupplierType }) {
  if (type === "PHARMACY") {
    return <Cross className="h-3.5 w-3.5 text-[#E6EAF0]" strokeWidth={1.5} />;
  }
  if (type === "WATER_DEPOT") {
    return (
      <Droplets className="h-3.5 w-3.5 text-[var(--safe)]" strokeWidth={1.5} />
    );
  }
  return <Package className="h-3.5 w-3.5 text-[var(--warn)]" strokeWidth={1.5} />;
}

export function SupplierMesh() {
  const { state, focusCoord } = useSwarm();

  const lockedIds = new Set(state.reservations.map((r) => r.supplierId));
  const activeDispatch =
    state.dispatches.find((d) => d.id === state.selectedDispatchId) ??
    state.dispatches[0];
  if (activeDispatch) {
    lockedIds.add(activeDispatch.supplierId);
  }

  return (
    <section
      aria-label="Civic suppliers"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-1">
        <h2 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
          Suppliers
        </h2>
        <span className="text-[11px] text-[#8B94A5]">
          {state.suppliers.length} connected
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {state.loading ? (
          <div className="flex flex-col gap-2 px-1">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-white/[0.06]">
            {state.suppliers.map((sup) => {
              const isLocked = lockedIds.has(sup.id);
              return (
                <li key={sup.id}>
                  <button
                    type="button"
                    onClick={() => focusCoord(sup.location)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-white/[0.04] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="hc-card flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-[#13161D]">
                        <SupplierIcon type={sup.type} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-sans text-[12.5px] font-medium text-[#E6EAF0]">
                          {sup.name}
                        </p>
                        <p className="mono mt-0.5 text-[10px] text-[#8B94A5]">
                          W:{sup.stock.water_litres} · M:{sup.stock.medicine_kits}{" "}
                          · R:{sup.stock.dry_ration_packs}
                        </p>
                      </div>
                    </div>
                    {isLocked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--safe)]">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[var(--safe)]"
                        />
                        Locked
                      </span>
                    ) : (
                      <span className="mono shrink-0 text-[10px] text-[#8B94A5]">
                        {sup.location.lat.toFixed(2)},{sup.location.lng.toFixed(2)}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
