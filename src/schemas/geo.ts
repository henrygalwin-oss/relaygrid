import { z } from "zod";

export const LatLngSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export type LatLng = z.infer<typeof LatLngSchema>;

export const PolygonSchema = z.object({
  ring: z.array(LatLngSchema).min(4),
});

export type Polygon = z.infer<typeof PolygonSchema>;

export const GeoJsonPositionSchema = z.tuple([
  z.number().finite().min(-180).max(180),
  z.number().finite().min(-90).max(90),
]);

export const GeoJsonPolygonFeatureSchema = z.object({
  type: z.literal("Feature"),
  properties: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  geometry: z.object({
    type: z.literal("Polygon"),
    coordinates: z.array(z.array(GeoJsonPositionSchema).min(4)).min(1),
  }),
});

export type GeoJsonPolygonFeature = z.infer<typeof GeoJsonPolygonFeatureSchema>;

export function normaliseRing(ring: readonly LatLng[]): LatLng[] {
  if (ring.length === 0) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last) return [...ring];
  if (first.lat === last.lat && first.lng === last.lng) {
    return [...ring];
  }
  return [...ring, { lat: first.lat, lng: first.lng }];
}

export function toGeoJSON(
  polygon: Polygon,
  properties: Record<string, string | number | boolean> = {}
): GeoJsonPolygonFeature {
  const closed = normaliseRing(polygon.ring);
  const coords: Array<[number, number]> = closed.map((pt) => [pt.lng, pt.lat]);
  return {
    type: "Feature",
    properties,
    geometry: {
      type: "Polygon",
      coordinates: [coords],
    },
  };
}
