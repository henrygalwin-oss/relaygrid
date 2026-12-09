import { z } from "zod";
import { AuditLogSchema, DispatchSchema, ReservationSchema } from "./dispatch";
import { HazardSchema } from "./hazard";
import { RelayPlanSchema } from "./route";

export const AgentNameEnum = z.enum([
  "SENTINEL",
  "QUARTERMASTER",
  "PATHFINDER",
  "DISPATCHER",
]);
export type AgentName = z.infer<typeof AgentNameEnum>;

export const AgentEventStatusEnum = z.enum([
  "RUNNING",
  "DONE",
  "FALLBACK",
  "ERROR",
]);
export type AgentEventStatus = z.infer<typeof AgentEventStatusEnum>;

export const AgentEventSchema = z.object({
  id: z.string().min(1),
  agent: AgentNameEnum,
  status: AgentEventStatusEnum,
  message: z.string().min(1).max(200),
  zodVerified: z.boolean(),
  at: z.string().datetime(),
  meta: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .optional(),
});
export type AgentEvent = z.infer<typeof AgentEventSchema>;

export const SwarmRunResultSchema = z.object({
  runId: z.string().min(1),
  hazard: HazardSchema,
  reservations: z.array(ReservationSchema),
  plan: RelayPlanSchema,
  dispatch: DispatchSchema,
  audit: AuditLogSchema,
  events: z.array(AgentEventSchema),
  degraded: z.boolean(),
});
export type SwarmRunResult = z.infer<typeof SwarmRunResultSchema>;
