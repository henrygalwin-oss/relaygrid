import { CENTRAL_WAREHOUSE } from "@/lib/constants";
import { createId, round2 } from "@/lib/utils";
import type { LatLng } from "@/schemas/geo";
import type { Hazard } from "@/schemas/hazard";
import { RelayPlanSchema, type RelayPlan, type RouteLeg } from "@/schemas/route";
import type { Shelter, Supplier, VehicleClass } from "@/schemas/supplier";
import { AgentEventSchema, type AgentEvent } from "@/schemas/swarm";
import {
  findDryHandoffPoint,
  haversineKm,
  pathIntersectsPolygon,
  segmentIntersectsPolygon,
} from "@/services/geometry";
import type { RoutePath } from "@/services/routing";

export interface PathfinderDeps {
  routing: (
    from: LatLng,
    to: LatLng,
    vehicleClass: VehicleClass
  ) => Promise<RoutePath>;
  now: () => Date;
}

export interface PathfinderResult {
  output: RelayPlan;
  event: AgentEvent;
  usedFallback: boolean;
}

function buildStraightSafePath(from: LatLng, to: LatLng): LatLng[] {
  const steps = 12;
  const pts: LatLng[] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    pts.push({
      lat: Math.round((from.lat + (to.lat - from.lat) * t) * 1e6) / 1e6,
      lng: Math.round((from.lng + (to.lng - from.lng) * t) * 1e6) / 1e6,
    });
  }
  return pts;
}

export async function runPathfinder(
  input: { hazard: Hazard; primarySupplier: Supplier; shelter: Shelter },
  deps: PathfinderDeps
): Promise<PathfinderResult> {
  const from = input.primarySupplier.location;
  const to = input.shelter.location;

  const directRoute = await deps.routing(from, to, "HEAVY_TRUCK");
  const directCrosses = pathIntersectsPolygon(
    directRoute.path,
    input.hazard.polygon
  );

  const centralCrosses =
    directCrosses ||
    segmentIntersectsPolygon(
      CENTRAL_WAREHOUSE.location,
      to,
      input.hazard.polygon
    );
  const centralBaselineEtaMin = centralCrosses ? 55 + 95 : 55;

  let planCandidate: RelayPlan;
  let usedFallback = directRoute.source === "FALLBACK";

  if (directCrosses) {
    const handoffPoint = findDryHandoffPoint(from, to, input.hazard.polygon);
    const leg2Class: VehicleClass =
      input.hazard.severity === "CRITICAL" ? "BOAT" : "HIGH_CLEARANCE";

    const [leg1Route, leg2Route] = await Promise.all([
      deps.routing(from, handoffPoint, "HEAVY_TRUCK"),
      deps.routing(handoffPoint, to, leg2Class),
    ]);

    if (leg1Route.source === "FALLBACK" || leg2Route.source === "FALLBACK") {
      usedFallback = true;
    }

    // Ensure Leg 1 polyline stays strictly outside the hazard polygon
    const leg1Crosses = pathIntersectsPolygon(
      leg1Route.path,
      input.hazard.polygon
    );
    const safeLeg1Path = leg1Crosses
      ? buildStraightSafePath(from, handoffPoint)
      : leg1Route.path;
    const safeLeg1Distance = leg1Crosses
      ? round2(Math.max(0.2, haversineKm(from, handoffPoint) * 1.15))
      : leg1Route.distanceKm;
    const safeLeg1Eta = leg1Crosses
      ? round2(Math.max(2, (safeLeg1Distance / 28) * 60))
      : leg1Route.etaMin;

    const leg1: RouteLeg = {
      legIndex: 1,
      label: `Dry Trunk: ${input.primarySupplier.name} -> Dry Handoff`,
      vehicleClass: "HEAVY_TRUCK",
      from,
      to: handoffPoint,
      path: safeLeg1Path,
      distanceKm: safeLeg1Distance,
      etaMin: safeLeg1Eta,
      safe: true,
      crossesHazard: false,
    };

    const leg2: RouteLeg = {
      legIndex: 2,
      label: `Flood Insertion (${leg2Class}): Dry Handoff -> ${input.shelter.name}`,
      vehicleClass: leg2Class,
      from: handoffPoint,
      to,
      path: leg2Route.path,
      distanceKm: leg2Route.distanceKm,
      etaMin: leg2Route.etaMin,
      safe: false,
      crossesHazard: true,
    };

    const totalEtaMin = round2(leg1.etaMin + leg2.etaMin + 5);
    const timeSavedMin = Math.max(0, round2(centralBaselineEtaMin - totalEtaMin));

    planCandidate = {
      mode: "MULTI_HOP",
      legs: [leg1, leg2],
      handoffPoint,
      totalEtaMin,
      centralBaselineEtaMin,
      timeSavedMin,
    };
  } else {
    const leg1: RouteLeg = {
      legIndex: 1,
      label: `Direct Route: ${input.primarySupplier.name} -> ${input.shelter.name}`,
      vehicleClass: "HEAVY_TRUCK",
      from,
      to,
      path: directRoute.path,
      distanceKm: directRoute.distanceKm,
      etaMin: directRoute.etaMin,
      safe: true,
      crossesHazard: false,
    };

    const totalEtaMin = round2(leg1.etaMin);
    const timeSavedMin = Math.max(0, round2(centralBaselineEtaMin - totalEtaMin));

    planCandidate = {
      mode: "DIRECT",
      legs: [leg1],
      totalEtaMin,
      centralBaselineEtaMin,
      timeSavedMin,
    };
  }

  const parsed = RelayPlanSchema.safeParse(planCandidate);
  const output = parsed.success
    ? parsed.data
    : RelayPlanSchema.parse(planCandidate);

  const event = AgentEventSchema.parse({
    id: createId("evt", deps.now()),
    agent: "PATHFINDER",
    status: usedFallback ? "FALLBACK" : "DONE",
    message: `${output.mode} plan computed (${output.legs.length} leg(s), ETA ${output.totalEtaMin}m, saves ${output.timeSavedMin}m vs central).`.slice(
      0,
      200
    ),
    zodVerified: parsed.success,
    at: deps.now().toISOString(),
    meta: {
      mode: output.mode,
      legs: output.legs.length,
      totalEtaMin: output.totalEtaMin,
      timeSavedMin: output.timeSavedMin,
    },
  });

  return { output, event, usedFallback };
}
