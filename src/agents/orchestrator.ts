import { HYDERABAD_FLASH_FLOOD_POLYGON } from "@/lib/constants";
import { createId, stableHash } from "@/lib/utils";
import type { RunSwarmRequest, Weather } from "@/schemas/api";
import {
  AuditLogSchema,
  DispatchSchema,
  type AuditLog,
  type Dispatch,
  type Reservation,
} from "@/schemas/dispatch";
import { toGeoJSON, type LatLng } from "@/schemas/geo";
import { HazardSchema, type Hazard } from "@/schemas/hazard";
import { RelayPlanSchema, type RelayPlan } from "@/schemas/route";
import type { Shelter, Stock, Supplier, VehicleClass } from "@/schemas/supplier";
import {
  AgentEventSchema,
  SwarmRunResultSchema,
  type AgentEvent,
  type AgentName,
  type SwarmRunResult,
} from "@/schemas/swarm";
import { createDefaultLlmClient, type LlmClient } from "@/services/llm.server";
import {
  buildDeterministicFallbackRoute,
  getRoadPath,
  type RoutePath,
} from "@/services/routing";
import { getStore, type Store } from "@/services/store";
import { getHyderabadWeather } from "@/services/weather";
import { runDispatcher } from "./dispatcherAgent";
import { runPathfinder } from "./pathfinderAgent";
import { runQuartermaster } from "./quartermasterAgent";
import { runSentinel } from "./sentinelAgent";

export interface SwarmDeps {
  store: Store;
  llm: LlmClient | null;
  weather: () => Promise<Weather>;
  routing: (
    from: LatLng,
    to: LatLng,
    vehicleClass: VehicleClass
  ) => Promise<RoutePath>;
  now: () => Date;
  llmRetryBaseMs?: number;
  llmRetryJitter?: boolean;
}

export function createDefaultDeps(): SwarmDeps {
  return {
    store: getStore(),
    llm: createDefaultLlmClient(),
    weather: () => getHyderabadWeather(),
    routing: (from, to, vehicleClass) => getRoadPath(from, to, vehicleClass),
    now: () => new Date(),
  };
}

function makeRunningEvent(agent: AgentName, message: string, now: Date): AgentEvent {
  return AgentEventSchema.parse({
    id: createId("evt", now),
    agent,
    status: "RUNNING",
    message: message.slice(0, 200),
    zodVerified: true,
    at: now.toISOString(),
  });
}

function makeErrorEvent(agent: AgentName, error: unknown, now: Date): AgentEvent {
  const detail = error instanceof Error ? error.message : "Unknown agent error";
  return AgentEventSchema.parse({
    id: createId("evt", now),
    agent,
    status: "ERROR",
    message: `Fallback engaged after error: ${detail}`.slice(0, 200),
    zodVerified: false,
    at: now.toISOString(),
  });
}

function mergeNeeds(shelter: Shelter, overrides: Partial<Stock>): Stock {
  return {
    water_litres: overrides.water_litres ?? shelter.needs.water_litres,
    medicine_kits: overrides.medicine_kits ?? shelter.needs.medicine_kits,
    dry_ration_packs:
      overrides.dry_ration_packs ?? shelter.needs.dry_ration_packs,
  };
}

export async function runSwarm(
  request: RunSwarmRequest,
  deps: SwarmDeps = createDefaultDeps()
): Promise<SwarmRunResult> {
  const runId = createId("run", deps.now());
  const events: AgentEvent[] = [];
  let degraded = false;

  const [shelters, suppliers, vehicles] = await Promise.all([
    deps.store.listShelters(),
    deps.store.listSuppliers(),
    deps.store.listVehicles(),
  ]);

  const shelter: Shelter = shelters.find((s) => s.id === request.shelterId) ??
    shelters[0] ?? {
      id: request.shelterId,
      name: "Chaderghat Relief Camp",
      location: { lat: 17.3733, lng: 78.4957 },
      capacity: 600,
      occupancy: 440,
      needs: { water_litres: 600, medicine_kits: 40, dry_ration_packs: 200 },
    };

  const needs = mergeNeeds(shelter, request.needs ?? {});

  // 1. SENTINEL
  events.push(
    makeRunningEvent("SENTINEL", "Evaluating weather and Musi flood corridor...", deps.now())
  );
  let hazard: Hazard;
  try {
    const sentinelRes = await runSentinel({ simulate: request.simulate }, deps);
    hazard = sentinelRes.output;
    events.push(sentinelRes.event);
    if (sentinelRes.usedFallback) degraded = true;
  } catch (err: unknown) {
    degraded = true;
    events.push(makeErrorEvent("SENTINEL", err, deps.now()));
    const now = deps.now();
    hazard = HazardSchema.parse({
      id: createId("haz", now),
      source: "SIMULATION",
      severity: "SEVERE",
      rainfallMmHr: 62,
      windKmh: 38,
      tempC: 27,
      polygon: HYDERABAD_FLASH_FLOOD_POLYGON,
      geojson: toGeoJSON(HYDERABAD_FLASH_FLOOD_POLYGON, { severity: "SEVERE" }),
      generatedAt: now.toISOString(),
      rationale: "Sentinel fallback hazard polygon activated along Musi corridor.",
    });
  }

  // 2. QUARTERMASTER
  events.push(
    makeRunningEvent(
      "QUARTERMASTER",
      `Sourcing dry inventory for ${shelter.name}...`,
      deps.now()
    )
  );
  let reservations: Reservation[] = [];
  let primarySupplier: Supplier = suppliers[0] ?? {
    id: "sup-fallback",
    name: "Fallback Relief Depot",
    type: "WATER_DEPOT",
    location: { lat: 17.3917, lng: 78.4687 },
    stock: { water_litres: 1000, medicine_kits: 50, dry_ration_packs: 300 },
    verified: true,
    onboardedAt: deps.now().toISOString(),
  };

  try {
    const qmRes = await runQuartermaster({ hazard, shelter, needs }, deps);
    reservations = qmRes.output;
    if (qmRes.primarySupplier) {
      primarySupplier = qmRes.primarySupplier;
    }
    events.push(qmRes.event);
    if (qmRes.usedFallback) degraded = true;
  } catch (err: unknown) {
    degraded = true;
    events.push(makeErrorEvent("QUARTERMASTER", err, deps.now()));
  }

  // 3. PATHFINDER
  events.push(
    makeRunningEvent(
      "PATHFINDER",
      `Computing hazard-aware relay route from ${primarySupplier.name}...`,
      deps.now()
    )
  );
  let plan: RelayPlan;
  try {
    const pfRes = await runPathfinder(
      { hazard, primarySupplier, shelter },
      deps
    );
    plan = pfRes.output;
    events.push(pfRes.event);
    if (pfRes.usedFallback) degraded = true;
  } catch (err: unknown) {
    degraded = true;
    events.push(makeErrorEvent("PATHFINDER", err, deps.now()));
    const fallbackRoute = buildDeterministicFallbackRoute(
      primarySupplier.location,
      shelter.location,
      "HEAVY_TRUCK"
    );
    plan = RelayPlanSchema.parse({
      mode: "DIRECT",
      legs: [
        {
          legIndex: 1,
          label: `Fallback Route: ${primarySupplier.name} -> ${shelter.name}`,
          vehicleClass: "HEAVY_TRUCK",
          from: primarySupplier.location,
          to: shelter.location,
          path: fallbackRoute.path,
          distanceKm: fallbackRoute.distanceKm,
          etaMin: fallbackRoute.etaMin,
          safe: true,
          crossesHazard: false,
        },
      ],
      totalEtaMin: fallbackRoute.etaMin,
      centralBaselineEtaMin: 55,
      timeSavedMin: Math.max(0, 55 - fallbackRoute.etaMin),
    });
  }

  // 4. DISPATCHER
  events.push(
    makeRunningEvent(
      "DISPATCHER",
      "Assigning fleet, generating Maps deep links, and staging audit log...",
      deps.now()
    )
  );
  let dispatch: Dispatch;
  let audit: AuditLog;
  try {
    const dispRes = await runDispatcher(
      {
        plan,
        reservations,
        shelter,
        primarySupplier,
        vehicles,
        hazard,
      },
      deps
    );
    dispatch = dispRes.output.dispatch;
    audit = dispRes.output.audit;
    events.push(dispRes.event);
    if (dispRes.usedFallback) degraded = true;
  } catch (err: unknown) {
    degraded = true;
    events.push(makeErrorEvent("DISPATCHER", err, deps.now()));
    const now = deps.now();
    const dspId = createId("dsp", now);
    dispatch = DispatchSchema.parse({
      id: dspId,
      status: "PENDING_APPROVAL",
      vehicleId: vehicles[0]?.id ?? "veh-fallback-1",
      driverId: vehicles[0]?.driverId ?? "drv-fallback",
      supplierId: primarySupplier.id,
      shelterId: shelter.id,
      manifest: [],
      plan,
      mapsLinks: {
        leg1: `https://www.google.com/maps/dir/?api=1&origin=${primarySupplier.location.lat},${primarySupplier.location.lng}&destination=${shelter.location.lat},${shelter.location.lng}&travelmode=driving`,
      },
      summary: `Fallback dispatch staged for ${shelter.name} pending approval.`,
      createdAt: now.toISOString(),
    });
    audit = AuditLogSchema.parse({
      id: createId("aud", now),
      dispatchId: dspId,
      agent: "DISPATCHER",
      decision: "Fallback dispatch staged as PENDING_APPROVAL",
      why: ["Dispatcher encountered an error and staged a safe fallback plan."],
      inputsHash: stableHash(runId),
      usedFallback: true,
      createdAt: now.toISOString(),
    });
  }

  return SwarmRunResultSchema.parse({
    runId,
    hazard,
    reservations,
    plan,
    dispatch,
    audit,
    events,
    degraded,
  });
}
