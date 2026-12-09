import { z } from "zod";
import { round2 } from "@/lib/utils";
import type { LatLng } from "@/schemas/geo";
import type { VehicleClass } from "@/schemas/supplier";
import { haversineKm } from "./geometry";

export interface RoutePath {
  path: LatLng[];
  distanceKm: number;
  etaMin: number;
  source: "OSRM" | "FALLBACK";
}

const OsrmResponseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        distance: z.number().finite().min(0),
        duration: z.number().finite().min(0),
        geometry: z.object({
          type: z.literal("LineString"),
          coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
        }),
      })
    )
    .min(1),
});

function speedKmhForVehicle(vehicleClass: VehicleClass): number {
  return vehicleClass === "HEAVY_TRUCK" ? 28 : 14;
}

/**
 * Deterministic quadratic Bezier fallback polyline (24 points, no randomness).
 */
export function buildDeterministicFallbackRoute(
  from: LatLng,
  to: LatLng,
  vehicleClass: VehicleClass
): RoutePath {
  const steps = 24;
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const midLat = (from.lat + to.lat) / 2;
  const midLng = (from.lng + to.lng) / 2;

  // Deterministic perpendicular offset (8% of chord)
  const sign = from.lat <= to.lat ? 1 : -1;
  const offsetScale = 0.08 * sign;
  const ctrlLat = midLat - dLng * offsetScale;
  const ctrlLng = midLng + dLat * offsetScale;

  const path: LatLng[] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const inv = 1 - t;
    const lat =
      inv * inv * from.lat + 2 * inv * t * ctrlLat + t * t * to.lat;
    const lng =
      inv * inv * from.lng + 2 * inv * t * ctrlLng + t * t * to.lng;
    path.push({
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
    });
  }

  const straightKm = haversineKm(from, to);
  const distanceKm = round2(Math.max(0.2, straightKm * 1.3));
  const speedKmh = speedKmhForVehicle(vehicleClass);
  const etaMin = round2(Math.max(2, (distanceKm / speedKmh) * 60));

  return {
    path,
    distanceKm,
    etaMin,
    source: "FALLBACK",
  };
}

export async function getRoadPath(
  from: LatLng,
  to: LatLng,
  vehicleClass: VehicleClass = "HEAVY_TRUCK"
): Promise<RoutePath> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      return buildDeterministicFallbackRoute(from, to, vehicleClass);
    }
    const raw: unknown = await res.json();
    const parsed = OsrmResponseSchema.safeParse(raw);
    if (!parsed.success || parsed.data.code !== "Ok") {
      return buildDeterministicFallbackRoute(from, to, vehicleClass);
    }

    const route = parsed.data.routes[0];
    if (!route) {
      return buildDeterministicFallbackRoute(from, to, vehicleClass);
    }

    const path: LatLng[] = route.geometry.coordinates.map(([lng, lat]) => ({
      lat,
      lng,
    }));
    const distanceKm = round2(Math.max(0.2, route.distance / 1000));
    const speedKmh = speedKmhForVehicle(vehicleClass);
    const baseMinutes = route.duration / 60;
    const vehicleAdjustedMin =
      vehicleClass === "HEAVY_TRUCK"
        ? Math.max(baseMinutes, (distanceKm / speedKmh) * 60)
        : (distanceKm / speedKmh) * 60;

    return {
      path,
      distanceKm,
      etaMin: round2(Math.max(2, vehicleAdjustedMin)),
      source: "OSRM",
    };
  } catch {
    return buildDeterministicFallbackRoute(from, to, vehicleClass);
  } finally {
    clearTimeout(timeout);
  }
}
