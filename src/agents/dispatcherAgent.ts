import { z } from "zod";
import { createId, stableHash } from "@/lib/utils";
import {
  AuditLogSchema,
  DispatchSchema,
  type AuditLog,
  type Dispatch,
  type ManifestItem,
  type Reservation,
  type Sku,
} from "@/schemas/dispatch";
import type { LatLng } from "@/schemas/geo";
import type { Hazard } from "@/schemas/hazard";
import type { RelayPlan } from "@/schemas/route";
import type { Shelter, Supplier, Vehicle, VehicleClass } from "@/schemas/supplier";
import { AgentEventSchema, type AgentEvent } from "@/schemas/swarm";
import { haversineKm } from "@/services/geometry";
import { generateStructured, type LlmClient } from "@/services/llm.server";
import type { Store } from "@/services/store";

export interface DispatcherDeps {
  store: Store;
  llm: LlmClient | null;
  now: () => Date;
  llmRetryBaseMs?: number;
  llmRetryJitter?: boolean;
}

export interface DispatcherResult {
  output: {
    dispatch: Dispatch;
    audit: AuditLog;
  };
  event: AgentEvent;
  usedFallback: boolean;
}

const DispatcherNarrativeSchema = z.object({
  summary: z.string().min(1).max(240),
  why: z.array(z.string().min(1).max(200)).min(1).max(6),
});

const DISPATCHER_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Concise dispatch summary (<=240 chars) citing only provided facts.",
    },
    why: {
      type: "array",
      items: { type: "string" },
      description: "Up to 6 factual bullet points explaining why this decision was made.",
    },
  },
  required: ["summary", "why"],
};

function buildMapsDirUrl(from: LatLng, to: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=driving`;
}

function consolidateManifest(reservations: readonly Reservation[]): ManifestItem[] {
  const totals = new Map<Sku, { quantity: number; unit: string }>();
  for (const res of reservations) {
    for (const item of res.items) {
      const prev = totals.get(item.sku);
      if (prev) {
        prev.quantity += item.quantity;
      } else {
        totals.set(item.sku, { quantity: item.quantity, unit: item.unit });
      }
    }
  }
  const manifest: ManifestItem[] = [];
  for (const [sku, info] of totals.entries()) {
    if (info.quantity > 0) {
      manifest.push({ sku, quantity: info.quantity, unit: info.unit });
    }
  }
  return manifest;
}

function pickNearestVehicle(
  vehicles: readonly Vehicle[],
  vehicleClass: VehicleClass,
  origin: LatLng,
  alreadyPicked: ReadonlySet<string>
): Vehicle | null {
  const candidates = vehicles.filter(
    (v) =>
      v.status === "AVAILABLE" &&
      v.class === vehicleClass &&
      !alreadyPicked.has(v.id)
  );
  if (candidates.length > 0) {
    candidates.sort(
      (a, b) => haversineKm(a.location, origin) - haversineKm(b.location, origin)
    );
    return candidates[0] ?? null;
  }

  // Fallback to any available vehicle
  const anyAvailable = vehicles.filter(
    (v) => v.status === "AVAILABLE" && !alreadyPicked.has(v.id)
  );
  if (anyAvailable.length > 0) {
    anyAvailable.sort(
      (a, b) => haversineKm(a.location, origin) - haversineKm(b.location, origin)
    );
    return anyAvailable[0] ?? null;
  }

  return vehicles.find((v) => v.class === vehicleClass) ?? vehicles[0] ?? null;
}

export async function runDispatcher(
  input: {
    plan: RelayPlan;
    reservations: Reservation[];
    shelter: Shelter;
    primarySupplier: Supplier;
    vehicles: Vehicle[];
    hazard: Hazard;
  },
  deps: DispatcherDeps
): Promise<DispatcherResult> {
  const now = deps.now();
  const pickedIds = new Set<string>();
  const assignedVehicles: Vehicle[] = [];

  for (const leg of input.plan.legs) {
    const chosen = pickNearestVehicle(
      input.vehicles,
      leg.vehicleClass,
      leg.from,
      pickedIds
    );
    if (chosen) {
      pickedIds.add(chosen.id);
      assignedVehicles.push(chosen);
      await deps.store.updateVehicle(chosen.id, { status: "ASSIGNED" });
    }
  }

  const primaryVehicle = assignedVehicles[0] ??
    input.vehicles[0] ?? {
      id: "veh-fallback-1",
      callsign: "HT-FALLBACK",
      class: "HEAVY_TRUCK" as const,
      status: "ASSIGNED" as const,
      location: input.primarySupplier.location,
      driverId: "drv-fallback",
    };

  const manifest = consolidateManifest(input.reservations);
  const leg1 = input.plan.legs[0];
  const leg2 = input.plan.legs[1];

  const mapsLinks = {
    leg1: leg1
      ? buildMapsDirUrl(leg1.from, leg1.to)
      : buildMapsDirUrl(input.primarySupplier.location, input.shelter.location),
    ...(input.plan.mode === "MULTI_HOP" && leg2
      ? { leg2: buildMapsDirUrl(leg2.from, leg2.to) }
      : {}),
  };

  const skippedCount = input.reservations.reduce(
    (sum, r) => sum + (r.fallbackFrom?.length ?? 0),
    0
  );
  const firstSkipped = input.reservations
    .flatMap((r) => r.fallbackFrom ?? [])
    .slice(0, 2);

  const facts = {
    shelterName: input.shelter.name,
    primarySupplier: input.primarySupplier.name,
    supplierCount: input.reservations.length,
    mode: input.plan.mode,
    severity: input.hazard.severity,
    rainfallMmHr: input.hazard.rainfallMmHr,
    totalEtaMin: input.plan.totalEtaMin,
    timeSavedMin: input.plan.timeSavedMin,
    vehicles: assignedVehicles.map((v) => `${v.callsign} (${v.class})`),
    skippedSuppliers: firstSkipped.map(
      (s) => `${s.supplierName}: ${s.reason}`
    ),
    skippedCount,
    manifest: manifest.map((m) => `${m.quantity} ${m.unit} ${m.sku}`),
  };

  const fallbackNarrative = (): { summary: string; why: string[] } => {
    const summary = `${input.plan.mode} relay to ${input.shelter.name} via ${primaryVehicle.callsign}; ETA ${input.plan.totalEtaMin}m (saves ${input.plan.timeSavedMin}m vs central). Pending human approval.`.slice(
      0,
      240
    );
    const why: string[] = [
      `Hazard severity ${input.hazard.severity} (${input.hazard.rainfallMmHr} mm/hr rainfall) triggered ${input.plan.mode} routing.`,
      `Sourced from ${input.reservations.length} dry verified supplier(s), led by ${input.primarySupplier.name}.`,
    ];
    if (firstSkipped.length > 0) {
      why.push(
        `Bypassed ${skippedCount} supplier(s) (e.g. ${firstSkipped.map((s) => `${s.supplierName} - ${s.reason}`).join("; ")}).`.slice(
          0,
          200
        )
      );
    }
    if (input.plan.mode === "MULTI_HOP" && leg2) {
      why.push(
        `Leg 1 HEAVY_TRUCK terminates at dry handoff; Leg 2 uses ${leg2.vehicleClass} across flood zone.`.slice(
          0,
          200
        )
      );
    }
    why.push(
      `Total ETA ${input.plan.totalEtaMin} min saves ${input.plan.timeSavedMin} min vs ${input.plan.centralBaselineEtaMin} min central warehouse baseline.`.slice(
        0,
        200
      )
    );
    why.push(
      "Human-in-the-loop gate active: dispatch saved as PENDING_APPROVAL for Command review."
    );
    return { summary, why: why.slice(0, 6) };
  };

  const llmResult = await generateStructured({
    fast: true,
    client: deps.llm,
    prompt:
      "Produce a dispatch summary (<=240 chars) and up to 6 concise 'why' audit bullets (each <=200 chars) citing ONLY the provided facts. Do not invent numbers or locations.",
    untrustedData: facts,
    schema: DispatcherNarrativeSchema,
    jsonSchema: DISPATCHER_JSON_SCHEMA,
    fallback: fallbackNarrative,
    retryBaseMs: deps.llmRetryBaseMs,
    retryJitter: deps.llmRetryJitter,
  });

  const dispatchId = createId("dsp", now);
  const dispatchCandidate: Dispatch = {
    id: dispatchId,
    status: "PENDING_APPROVAL",
    vehicleId: primaryVehicle.id,
    driverId: primaryVehicle.driverId,
    supplierId: input.primarySupplier.id,
    shelterId: input.shelter.id,
    manifest,
    plan: input.plan,
    mapsLinks,
    summary: llmResult.value.summary.slice(0, 240),
    createdAt: now.toISOString(),
  };

  const parsedDispatch = DispatchSchema.safeParse(dispatchCandidate);
  const dispatch = parsedDispatch.success
    ? parsedDispatch.data
    : DispatchSchema.parse({
        ...dispatchCandidate,
        summary: fallbackNarrative().summary,
      });

  const auditCandidate: AuditLog = {
    id: createId("aud", now),
    dispatchId: dispatch.id,
    agent: "DISPATCHER",
    decision: `${input.plan.mode} dispatch staged as PENDING_APPROVAL for ${input.shelter.name}`,
    why: llmResult.value.why.slice(0, 6).map((b) => b.slice(0, 200)),
    inputsHash: stableHash(JSON.stringify(facts)),
    usedFallback: llmResult.usedFallback,
    createdAt: now.toISOString(),
  };

  const parsedAudit = AuditLogSchema.safeParse(auditCandidate);
  const audit = parsedAudit.success
    ? parsedAudit.data
    : AuditLogSchema.parse({
        ...auditCandidate,
        why: fallbackNarrative().why,
      });

  await Promise.all([
    deps.store.saveDispatch(dispatch),
    deps.store.appendAudit(audit),
  ]);

  const event = AgentEventSchema.parse({
    id: createId("evt", deps.now()),
    agent: "DISPATCHER",
    status: llmResult.usedFallback ? "FALLBACK" : "DONE",
    message: `Staged dispatch ${dispatch.id} (PENDING_APPROVAL) with ${assignedVehicles.length} vehicle(s) & audit log.`.slice(
      0,
      200
    ),
    zodVerified: parsedDispatch.success && parsedAudit.success,
    at: deps.now().toISOString(),
    meta: {
      dispatchId: dispatch.id,
      status: dispatch.status,
      vehicleId: dispatch.vehicleId,
    },
  });

  return {
    output: { dispatch, audit },
    event,
    usedFallback: llmResult.usedFallback,
  };
}
