import { z } from "zod";
import { RelayPlanSchema } from "./route";

export const SkuEnum = z.enum(["WATER", "MEDICINE", "RATIONS"]);
export type Sku = z.infer<typeof SkuEnum>;

export const ManifestItemSchema = z.object({
  sku: SkuEnum,
  quantity: z.number().int().gt(0),
  unit: z.string().min(1),
});
export type ManifestItem = z.infer<typeof ManifestItemSchema>;

export const FallbackRecordSchema = z.object({
  supplierId: z.string().min(1),
  supplierName: z.string().min(1),
  reason: z.string().min(1),
});
export type FallbackRecord = z.infer<typeof FallbackRecordSchema>;

export const ReservationSchema = z.object({
  supplierId: z.string().min(1),
  supplierName: z.string().min(1),
  items: z.array(ManifestItemSchema),
  distanceKm: z.number().finite().min(0),
  fallbackFrom: z.array(FallbackRecordSchema).optional(),
});
export type Reservation = z.infer<typeof ReservationSchema>;

export const DispatchStatusEnum = z.enum([
  "PENDING_APPROVAL",
  "APPROVED",
  "OVERRIDDEN",
  "EN_ROUTE",
  "DELIVERED",
]);
export type DispatchStatus = z.infer<typeof DispatchStatusEnum>;

export const MapsLinksSchema = z.object({
  leg1: z.string().url(),
  leg2: z.string().url().optional(),
});
export type MapsLinks = z.infer<typeof MapsLinksSchema>;

export const DispatchSchema = z.object({
  id: z.string().min(1),
  status: DispatchStatusEnum,
  vehicleId: z.string().min(1),
  driverId: z.string().min(1),
  supplierId: z.string().min(1),
  shelterId: z.string().min(1),
  manifest: z.array(ManifestItemSchema),
  plan: RelayPlanSchema,
  mapsLinks: MapsLinksSchema,
  summary: z.string().min(1).max(240),
  note: z.string().max(200).optional(),
  createdAt: z.string().datetime(),
});
export type Dispatch = z.infer<typeof DispatchSchema>;

export const AuditLogSchema = z.object({
  id: z.string().min(1),
  dispatchId: z.string().min(1),
  agent: z.string().min(1),
  decision: z.string().min(1),
  why: z.array(z.string().min(1).max(200)).max(6),
  inputsHash: z.string().min(1),
  usedFallback: z.boolean(),
  createdAt: z.string().datetime(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;
