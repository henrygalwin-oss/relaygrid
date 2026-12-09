import type { LatLng, Polygon } from "@/schemas/geo";
import { normaliseRing } from "@/schemas/geo";

const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EPS = 1e-10;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function isPointOnSegment(p: LatLng, a: LatLng, b: LatLng): boolean {
  const cross =
    (p.lat - a.lat) * (b.lng - a.lng) - (p.lng - a.lng) * (b.lat - a.lat);
  if (Math.abs(cross) > EPS) return false;
  const minLat = Math.min(a.lat, b.lat) - EPS;
  const maxLat = Math.max(a.lat, b.lat) + EPS;
  const minLng = Math.min(a.lng, b.lng) - EPS;
  const maxLng = Math.max(a.lng, b.lng) + EPS;
  return (
    p.lat >= minLat && p.lat <= maxLat && p.lng >= minLng && p.lng <= maxLng
  );
}

/**
 * Ray-casting point-in-polygon check (inclusive of boundary).
 */
export function pointInPolygon(point: LatLng, polygon: Polygon): boolean {
  const ring = normaliseRing(polygon.ring);
  if (ring.length < 4) return false;

  let inside = false;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const a = ring[i];
    const b = ring[i + 1];
    if (!a || !b) continue;

    if (isPointOnSegment(point, a, b)) {
      return true;
    }

    const intersects =
      a.lat > point.lat !== b.lat > point.lat &&
      point.lng <
        ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng;

    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function orientation(p: LatLng, q: LatLng, r: LatLng): number {
  const val =
    (q.lat - p.lat) * (r.lng - q.lng) - (q.lng - p.lng) * (r.lat - q.lat);
  if (Math.abs(val) <= EPS) return 0;
  return val > 0 ? 1 : 2;
}

export function segmentsIntersect(
  a1: LatLng,
  a2: LatLng,
  b1: LatLng,
  b2: LatLng
): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && isPointOnSegment(b1, a1, a2)) return true;
  if (o2 === 0 && isPointOnSegment(b2, a1, a2)) return true;
  if (o3 === 0 && isPointOnSegment(a1, b1, b2)) return true;
  if (o4 === 0 && isPointOnSegment(a2, b1, b2)) return true;

  return false;
}

export function segmentIntersectsPolygon(
  a: LatLng,
  b: LatLng,
  polygon: Polygon
): boolean {
  if (pointInPolygon(a, polygon) || pointInPolygon(b, polygon)) {
    return true;
  }
  const ring = normaliseRing(polygon.ring);
  for (let i = 0; i < ring.length - 1; i += 1) {
    const p1 = ring[i];
    const p2 = ring[i + 1];
    if (!p1 || !p2) continue;
    if (segmentsIntersect(a, b, p1, p2)) {
      return true;
    }
  }
  return false;
}

export function pathIntersectsPolygon(
  path: readonly LatLng[],
  polygon: Polygon
): boolean {
  if (path.length === 0) return false;
  if (path.length === 1) {
    const only = path[0];
    return only ? pointInPolygon(only, polygon) : false;
  }
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    if (!a || !b) continue;
    if (segmentIntersectsPolygon(a, b, polygon)) {
      return true;
    }
  }
  return false;
}

export function polygonCentroid(polygon: Polygon): LatLng {
  const pts = polygon.ring;
  if (pts.length === 0) return { lat: 0, lng: 0 };
  let sumLat = 0;
  let sumLng = 0;
  for (const pt of pts) {
    sumLat += pt.lat;
    sumLng += pt.lng;
  }
  return {
    lat: sumLat / pts.length,
    lng: sumLng / pts.length,
  };
}

function offsetByKm(origin: LatLng, distanceKm: number, bearingRad: number): LatLng {
  const latRad = origin.lat * DEG_TO_RAD;
  const dLat = (distanceKm * Math.cos(bearingRad)) / 111.32;
  const dLng =
    (distanceKm * Math.sin(bearingRad)) /
    (111.32 * Math.max(0.1, Math.cos(latRad)));
  return {
    lat: Math.round((origin.lat + dLat) * 1e6) / 1e6,
    lng: Math.round((origin.lng + dLng) * 1e6) / 1e6,
  };
}

/**
 * Finds a dry handoff point just outside the flood polygon (~1.2 km beyond
 * centroid-to-vertex max radius). Minimises dist(from, point) + dist(point, to)
 * among candidates that are outside the polygon and whose Leg 1 (from -> point)
 * does not cross the polygon. Leg 2 (point -> to) may cross the polygon.
 */
export function findDryHandoffPoint(
  from: LatLng,
  to: LatLng,
  polygon: Polygon
): LatLng {
  const centroid = polygonCentroid(polygon);
  let maxRadiusKm = 0.5;
  for (const pt of polygon.ring) {
    const d = haversineKm(centroid, pt);
    if (d > maxRadiusKm) {
      maxRadiusKm = d;
    }
  }

  const buffersKm = [1.2, 1.8, 2.5];
  const samples = 72;

  let bestPoint: LatLng | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const bufferKm of buffersKm) {
    const radiusKm = maxRadiusKm + bufferKm;
    for (let i = 0; i < samples; i += 1) {
      const angle = (2 * Math.PI * i) / samples;
      const candidate = offsetByKm(centroid, radiusKm, angle);
      if (pointInPolygon(candidate, polygon)) continue;
      if (segmentIntersectsPolygon(from, candidate, polygon)) continue;

      const score = haversineKm(from, candidate) + haversineKm(candidate, to);
      if (score < bestScore) {
        bestScore = score;
        bestPoint = candidate;
      }
    }
    if (bestPoint) {
      return bestPoint;
    }
  }

  // Deterministic fallback: point 1.2 km outside the polygon along the centroid -> from ray
  const bearing = Math.atan2(from.lng - centroid.lng, from.lat - centroid.lat);
  const fallbackBearing = Number.isFinite(bearing) ? bearing : 0;
  const fallback = offsetByKm(
    centroid,
    maxRadiusKm + 1.2,
    fallbackBearing * RAD_TO_DEG * DEG_TO_RAD
  );
  return fallback;
}
