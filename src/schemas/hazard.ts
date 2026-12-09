import { z } from "zod";
import { GeoJsonPolygonFeatureSchema, PolygonSchema } from "./geo";

export const SeverityEnum = z.enum(["LOW", "MODERATE", "SEVERE", "CRITICAL"]);
export type Severity = z.infer<typeof SeverityEnum>;

export const HazardSourceEnum = z.enum(["OPEN_METEO", "SIMULATION"]);
export type HazardSource = z.infer<typeof HazardSourceEnum>;

export const HazardSchema = z.object({
  id: z.string().min(1),
  source: HazardSourceEnum,
  severity: SeverityEnum,
  rainfallMmHr: z.number().finite().min(0),
  windKmh: z.number().finite().min(0),
  tempC: z.number().finite(),
  polygon: PolygonSchema,
  geojson: GeoJsonPolygonFeatureSchema,
  generatedAt: z.string().datetime(),
  rationale: z.string().min(1).max(280),
});

export type Hazard = z.infer<typeof HazardSchema>;
