import { z } from "zod";
import { AuditLogSchema, DispatchSchema } from "./dispatch";
import { HazardSchema } from "./hazard";
import {
  ShelterSchema,
  StockSchema,
  SupplierSchema,
  VehicleSchema,
} from "./supplier";

export const RunSwarmRequestSchema = z
  .object({
    shelterId: z.string().min(1),
    simulate: z.boolean().default(false),
    needs: StockSchema.partial().default({}),
  })
  .strict();
export type RunSwarmRequest = z.infer<typeof RunSwarmRequestSchema>;

export const ApproveRequestSchema = z
  .object({
    dispatchId: z.string().min(1),
    decision: z.enum(["APPROVE", "OVERRIDE"]),
    note: z.string().trim().max(200).optional(),
  })
  .strict();
export type ApproveRequest = z.infer<typeof ApproveRequestSchema>;

export const FloodToggleRequestSchema = z
  .object({
    active: z.boolean(),
  })
  .strict();
export type FloodToggleRequest = z.infer<typeof FloodToggleRequestSchema>;

export const FloodStateSchema = z.object({
  active: z.boolean(),
  updatedAt: z.string().datetime(),
  updatedBy: z.string().optional(),
});
export type FloodState = z.infer<typeof FloodStateSchema>;

export const WeatherSchema = z.object({
  tempC: z.number().finite(),
  rainfallMmHr: z.number().finite().min(0),
  windKmh: z.number().finite().min(0),
  source: z.enum(["OPEN_METEO", "FALLBACK"]),
  fetchedAt: z.string().datetime(),
});
export type Weather = z.infer<typeof WeatherSchema>;

export const SwarmStateResponseSchema = z.object({
  hazard: HazardSchema.nullable(),
  suppliers: z.array(SupplierSchema),
  shelters: z.array(ShelterSchema),
  vehicles: z.array(VehicleSchema),
  dispatches: z.array(DispatchSchema),
  audit: z.array(AuditLogSchema),
  flood: FloodStateSchema,
});
export type SwarmStateResponse = z.infer<typeof SwarmStateResponseSchema>;
