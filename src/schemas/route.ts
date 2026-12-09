import { z } from "zod";
import { LatLngSchema } from "./geo";
import { VehicleClassEnum } from "./supplier";

export const RouteLegSchema = z.object({
  legIndex: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  label: z.string().min(1),
  vehicleClass: VehicleClassEnum,
  from: LatLngSchema,
  to: LatLngSchema,
  path: z.array(LatLngSchema).min(2),
  distanceKm: z.number().finite().min(0),
  etaMin: z.number().finite().min(0),
  safe: z.boolean(),
  crossesHazard: z.boolean(),
});
export type RouteLeg = z.infer<typeof RouteLegSchema>;

export const RelayModeEnum = z.enum(["DIRECT", "MULTI_HOP"]);
export type RelayMode = z.infer<typeof RelayModeEnum>;

export const RelayPlanSchema = z
  .object({
    mode: RelayModeEnum,
    legs: z.array(RouteLegSchema).min(1).max(2),
    handoffPoint: LatLngSchema.optional(),
    totalEtaMin: z.number().finite().min(0),
    centralBaselineEtaMin: z.number().finite().min(0),
    timeSavedMin: z.number().finite().min(0),
  })
  .superRefine((plan, ctx) => {
    if (plan.mode === "MULTI_HOP") {
      if (!plan.handoffPoint) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["handoffPoint"],
          message: "handoffPoint is required when mode is MULTI_HOP",
        });
      }
      if (plan.legs.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["legs"],
          message: "MULTI_HOP plan must have exactly 2 legs",
        });
      }
    }
  });
export type RelayPlan = z.infer<typeof RelayPlanSchema>;
