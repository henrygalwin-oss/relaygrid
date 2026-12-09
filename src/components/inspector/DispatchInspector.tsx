"use client";

import { CheckCircle2, Download, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import type { DispatchStatus } from "@/schemas";
import { ReasoningCard } from "./ReasoningCard";
import { RelayBreakdown } from "./RelayBreakdown";

type InspectorTab = "ROUTE" | "AUDIT";

function formatStatusLabel(status: DispatchStatus): string {
  switch (status) {
    case "PENDING_APPROVAL":
      return "Pending Approval";
    case "APPROVED":
      return "Approved";
    case "EN_ROUTE":
      return "En Route";
    case "DELIVERED":
      return "Delivered";
    case "OVERRIDDEN":
      return "Overridden";
  }
}

function statusDotClass(status: DispatchStatus): string {
  switch (status) {
    case "EN_ROUTE":
    case "APPROVED":
    case "DELIVERED":
      return "bg-[var(--safe)]";
    case "PENDING_APPROVAL":
      return "bg-[var(--warn)]";
    case "OVERRIDDEN":
      return "bg-[var(--hazard)]";
  }
}

export function DispatchInspector() {
  const { state, approveDispatch } = useSwarm();
  const [activeTab, setActiveTab] = useState<InspectorTab>("ROUTE");
  const [submitting, setSubmitting] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideNote, setOverrideNote] = useState("");

  const dispatch =
    state.dispatches.find((d) => d.id === state.selectedDispatchId) ??
    state.dispatches[0] ??
    null;

  const audit = dispatch
    ? (state.audit.find((a) => a.dispatchId === dispatch.id) ?? null)
    : null;

  const primarySupplier = dispatch
    ? state.suppliers.find((s) => s.id === dispatch.supplierId)
    : null;

  const isPending = dispatch?.status === "PENDING_APPROVAL";

  const handleDecision = async (decision: "APPROVE" | "OVERRIDE") => {
    if (!dispatch || submitting) return;
    setSubmitting(true);
    try {
      const ok = await approveDispatch(
        dispatch.id,
        decision,
        decision === "OVERRIDE" ? overrideNote.trim() || undefined : undefined
      );
      if (ok) {
        setOverrideOpen(false);
        setOverrideNote("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportAudit = () => {
    if (!dispatch) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      dispatchId: dispatch.id,
      status: dispatch.status,
      shelterId: dispatch.shelterId,
      supplierId: dispatch.supplierId,
      vehicleId: dispatch.vehicleId,
      driverId: dispatch.driverId,
      createdAt: dispatch.createdAt,
      summary: dispatch.summary,
      manifest: dispatch.manifest,
      relayPlan: {
        mode: dispatch.plan.mode,
        totalEtaMin: dispatch.plan.totalEtaMin,
        centralBaselineEtaMin: dispatch.plan.centralBaselineEtaMin,
        timeSavedMin: dispatch.plan.timeSavedMin,
        handoffPoint: dispatch.plan.handoffPoint ?? null,
        legs: dispatch.plan.legs.map((l) => ({
          legIndex: l.legIndex,
          label: l.label,
          vehicleClass: l.vehicleClass,
          from: l.from,
          to: l.to,
          distanceKm: l.distanceKm,
          etaMin: l.etaMin,
          safe: l.safe,
          crossesHazard: l.crossesHazard,
        })),
      },
      mapsLinks: dispatch.mapsLinks,
      audit: audit
        ? {
            id: audit.id,
            agent: audit.agent,
            decision: audit.decision,
            why: audit.why,
            inputsHash: audit.inputsHash,
            usedFallback: audit.usedFallback,
            createdAt: audit.createdAt,
          }
        : null,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relaygrid-audit-${dispatch.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      id="dispatch-inspector"
      tabIndex={-1}
      aria-label="Dispatch plan inspector"
      className="flex h-full min-h-0 flex-col border-l border-white/[0.08] bg-[#0C0E12]"
    >
      {/* Always-Visible Top Header */}
      <div className="shrink-0 border-b border-white/[0.08] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
            Dispatch Plan
          </h2>
          {dispatch ? (
            <button
              type="button"
              onClick={handleExportAudit}
              aria-label="Export audit JSON report"
              title="Download relaygrid-audit JSON report"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.1] px-2 py-1 text-[11px] font-medium text-[#8B94A5] transition-colors hover:border-white/25 hover:text-[#F4F6F8] cursor-pointer"
            >
              <Download className="h-3 w-3" strokeWidth={1.5} />
              <span>Export</span>
            </button>
          ) : null}
        </div>

        {dispatch ? (
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6EAF0]">
              <span
                aria-hidden="true"
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  statusDotClass(dispatch.status)
                )}
              />
              <span>
                {formatStatusLabel(dispatch.status)} ·{" "}
                {dispatch.plan.mode === "MULTI_HOP" ? "Multi-Hop" : "Direct"}
              </span>
            </span>
            <span className="mono text-[10px] text-[#8B94A5]">
              {dispatch.id}
            </span>
          </div>
        ) : null}
      </div>

      {state.loading ? (
        <div className="flex flex-1 flex-col gap-3 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : !dispatch ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-6 text-center">
          <div className="hc-card flex h-10 w-10 items-center justify-center rounded-md border border-white/[0.08] bg-[#13161D] text-[#8B94A5]">
            <FileSpreadsheet className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <p className="font-sans text-[13px] font-semibold text-[#F4F6F8]">
            No active dispatch
          </p>
          <p className="text-xs text-[#8B94A5]">
            Trigger a flood scenario to generate a verified relay plan.
          </p>
        </div>
      ) : (
        <>
          {/* Segmented 2-Tab Switcher */}
          <div className="shrink-0 px-4 pt-3">
            <div
              role="tablist"
              aria-label="Dispatch details"
              className="hc-card grid w-full grid-cols-2 rounded-md border border-white/[0.08] bg-[#13161D] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "ROUTE"}
                onClick={() => setActiveTab("ROUTE")}
                className={cn(
                  "rounded-[4px] px-2.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer",
                  activeTab === "ROUTE"
                    ? "bg-white/[0.09] text-[#F4F6F8]"
                    : "text-[#8B94A5] hover:text-[#E6EAF0]"
                )}
              >
                Route Plan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "AUDIT"}
                onClick={() => setActiveTab("AUDIT")}
                className={cn(
                  "rounded-[4px] px-2.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer",
                  activeTab === "AUDIT"
                    ? "bg-white/[0.09] text-[#F4F6F8]"
                    : "text-[#8B94A5] hover:text-[#E6EAF0]"
                )}
              >
                Cargo &amp; Audit
              </button>
            </div>
          </div>

          {/* Scrollable Tab Body */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {activeTab === "ROUTE" ? (
              <>
                <p className="font-sans text-[12.5px] leading-[1.5] text-[#E6EAF0]">
                  {dispatch.summary}
                </p>
                <RelayBreakdown plan={dispatch.plan} vehicles={state.vehicles} />
              </>
            ) : (
              <>
                <section
                  aria-label="Cargo manifest"
                  className="hc-card overflow-hidden rounded-md border border-white/[0.08] bg-[#13161D]"
                >
                  <div className="border-b border-white/[0.08] px-4 py-2.5">
                    <h3 className="font-sans text-[13px] font-semibold tracking-tight text-[#F4F6F8]">
                      Cargo Manifest
                    </h3>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-[11px] text-[#8B94A5]">
                        <th className="px-4 py-2 font-medium">Item</th>
                        <th className="px-4 py-2 text-right font-medium">Qty</th>
                        <th className="px-4 py-2 font-medium">Supplier</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {dispatch.manifest.map((item) => (
                        <tr key={item.sku}>
                          <td className="mono px-4 py-2.5 text-[11px] font-medium text-[#F4F6F8]">
                            {item.sku}
                          </td>
                          <td className="mono px-4 py-2.5 text-right text-[11px] text-[#E6EAF0]">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="max-w-[125px] truncate px-4 py-2.5 font-sans text-xs text-[#8B94A5]">
                            {primarySupplier?.name ?? dispatch.supplierId}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <ReasoningCard audit={audit} />
              </>
            )}
          </div>

          {/* Sticky Bottom HITL Bar */}
          <div className="shrink-0 border-t border-white/[0.08] bg-[#0C0E12] p-4">
            {overrideOpen && isPending ? (
              <div className="mb-3 flex flex-col gap-2">
                <label
                  htmlFor="override-note"
                  className="font-sans text-xs font-medium text-[#E6EAF0]"
                >
                  Override reason (max 200 chars)
                </label>
                <input
                  id="override-note"
                  type="text"
                  maxLength={200}
                  value={overrideNote}
                  onChange={(e) => setOverrideNote(e.target.value)}
                  placeholder="Enter operator override directive..."
                  className="w-full rounded-md border border-white/[0.12] bg-[#13161D] px-3 py-2 text-xs text-[#F4F6F8] placeholder:text-[#8B94A5]"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setOverrideOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={submitting}
                    onClick={() => void handleDecision("OVERRIDE")}
                  >
                    Confirm Override
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="primary"
                size="md"
                disabled={!isPending || submitting}
                onClick={() => void handleDecision("APPROVE")}
              >
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>
                  {submitting
                    ? "Updating..."
                    : isPending
                      ? "Approve Dispatch"
                      : formatStatusLabel(dispatch.status)}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={!isPending || submitting}
                onClick={() => setOverrideOpen((v) => !v)}
              >
                <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Override</span>
              </Button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
