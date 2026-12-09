import { z } from "zod";
import { HYDERABAD_BOUNDS } from "@/lib/constants";
import { containsInjection } from "@/services/sanitize";
import { LatLngSchema } from "./geo";

function isSafeUserText(value: string): boolean {
  return !containsInjection(value);
}

export const SupplierTypeEnum = z.enum([
  "PHARMACY",
  "WATER_DEPOT",
  "KIRANA_WHOLESALE",
]);
export type SupplierType = z.infer<typeof SupplierTypeEnum>;

export const StockSchema = z.object({
  water_litres: z.number().int().min(0),
  medicine_kits: z.number().int().min(0),
  dry_ration_packs: z.number().int().min(0),
});
export type Stock = z.infer<typeof StockSchema>;

export const SupplierSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  type: SupplierTypeEnum,
  location: LatLngSchema,
  stock: StockSchema,
  verified: z.boolean(),
  phone: z.string().max(30).optional(),
  onboardedAt: z.string().datetime(),
});
export type Supplier = z.infer<typeof SupplierSchema>;

const OnboardingStockSchema = z
  .object({
    water_litres: z.number().int().min(0).max(100000),
    medicine_kits: z.number().int().min(0).max(100000),
    dry_ration_packs: z.number().int().min(0).max(100000),
  })
  .strict();

const HyderabadLatLngSchema = z
  .object({
    lat: z
      .number()
      .finite()
      .min(HYDERABAD_BOUNDS.minLat, "Latitude outside Hyderabad region")
      .max(HYDERABAD_BOUNDS.maxLat, "Latitude outside Hyderabad region"),
    lng: z
      .number()
      .finite()
      .min(HYDERABAD_BOUNDS.minLng, "Longitude outside Hyderabad region")
      .max(HYDERABAD_BOUNDS.maxLng, "Longitude outside Hyderabad region"),
  })
  .strict();

export const SupplierInputSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .refine(isSafeUserText, "Invalid characters in supplier id")
      .optional(),
    name: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .refine(isSafeUserText, "Disallowed characters or prompt-injection pattern in name"),
    type: SupplierTypeEnum,
    location: HyderabadLatLngSchema,
    stock: OnboardingStockSchema,
    phone: z
      .string()
      .trim()
      .min(6)
      .max(30)
      .refine(isSafeUserText, "Disallowed characters in phone")
      .optional(),
  })
  .strict();
export type SupplierInput = z.infer<typeof SupplierInputSchema>;

export const ShelterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  location: LatLngSchema,
  capacity: z.number().int().min(0),
  occupancy: z.number().int().min(0),
  needs: StockSchema,
});
export type Shelter = z.infer<typeof ShelterSchema>;

export const VehicleClassEnum = z.enum([
  "HEAVY_TRUCK",
  "HIGH_CLEARANCE",
  "BOAT",
]);
export type VehicleClass = z.infer<typeof VehicleClassEnum>;

export const VehicleStatusEnum = z.enum(["AVAILABLE", "ASSIGNED", "OFFLINE"]);
export type VehicleStatus = z.infer<typeof VehicleStatusEnum>;

export const VehicleSchema = z.object({
  id: z.string().min(1),
  callsign: z.string().min(1).max(40),
  class: VehicleClassEnum,
  status: VehicleStatusEnum,
  location: LatLngSchema,
  driverId: z.string().min(1),
});
export type Vehicle = z.infer<typeof VehicleSchema>;
