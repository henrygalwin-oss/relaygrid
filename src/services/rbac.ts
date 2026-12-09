import { z } from "zod";
import type { DispatchStatus } from "@/schemas/dispatch";

export const RoleSchema = z.enum(["COMMAND", "DRIVER"]);
export type Role = z.infer<typeof RoleSchema>;

const COMMAND_TRANSITIONS: Record<DispatchStatus, readonly DispatchStatus[]> = {
  PENDING_APPROVAL: ["APPROVED", "EN_ROUTE", "OVERRIDDEN"],
  APPROVED: ["EN_ROUTE", "OVERRIDDEN"],
  EN_ROUTE: ["DELIVERED", "OVERRIDDEN"],
  OVERRIDDEN: [],
  DELIVERED: [],
};

const DRIVER_TRANSITIONS: Record<DispatchStatus, readonly DispatchStatus[]> = {
  PENDING_APPROVAL: [],
  APPROVED: ["EN_ROUTE"],
  EN_ROUTE: ["DELIVERED"],
  OVERRIDDEN: [],
  DELIVERED: [],
};

export function canTransition(
  from: DispatchStatus,
  to: DispatchStatus,
  role: Role
): boolean {
  const table = role === "COMMAND" ? COMMAND_TRANSITIONS : DRIVER_TRANSITIONS;
  return table[from].includes(to);
}
