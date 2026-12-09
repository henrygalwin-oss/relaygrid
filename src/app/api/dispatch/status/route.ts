import { NextResponse } from "next/server";
import { z } from "zod";
import { createId, stableHash } from "@/lib/utils";
import { AuditLogSchema, DispatchStatusEnum } from "@/schemas/dispatch";
import {
  getClientIp,
  handle,
  HttpError,
  parseJsonBody,
  requireRole,
  validationErrorResponse,
} from "@/services/auth.server";
import { createLimiter } from "@/services/rateLimit";
import { canTransition } from "@/services/rbac";
import { getStore } from "@/services/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statusLimiter = createLimiter({ maxPerMinute: 20 });

const StatusUpdateSchema = z
  .object({
    dispatchId: z.string().min(1),
    status: DispatchStatusEnum,
  })
  .strict();

export const POST = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND", "DRIVER"]);
  const rateCheck = statusLimiter.check(`${getClientIp(req)}:${session.role}`);
  if (!rateCheck.allowed) {
    throw new HttpError(
      429,
      "Rate limit exceeded",
      "RATE_LIMITED",
      rateCheck.retryAfterSec
    );
  }

  const body = await parseJsonBody(req);
  const parsed = StatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const store = getStore();
  const existing = (await store.listDispatches()).find(
    (d) => d.id === parsed.data.dispatchId
  );
  if (!existing) {
    return NextResponse.json(
      { error: "NOT_FOUND", message: "Dispatch not found" },
      { status: 404 }
    );
  }

  if (
    session.role === "DRIVER" &&
    session.mode === "FIREBASE" &&
    existing.driverId !== session.uid
  ) {
    throw new HttpError(
      403,
      "Driver can only update their assigned dispatch",
      "FORBIDDEN"
    );
  }

  if (!canTransition(existing.status, parsed.data.status, session.role)) {
    throw new HttpError(
      403,
      `Transition ${existing.status} -> ${parsed.data.status} not permitted for ${session.role}`,
      "INVALID_TRANSITION"
    );
  }

  const updated = await store.updateDispatch(existing.id, {
    status: parsed.data.status,
  });
  if (!updated) {
    return NextResponse.json(
      { error: "NOT_FOUND", message: "Dispatch not found" },
      { status: 404 }
    );
  }

  const now = new Date();
  const audit = AuditLogSchema.parse({
    id: createId("aud", now),
    dispatchId: updated.id,
    agent: session.role === "DRIVER" ? "FIELD_DRIVER" : "HUMAN_COMMAND",
    decision: `Status updated to ${updated.status} by ${session.uid}`,
    why: [`Dispatch transitioned from ${existing.status} to ${updated.status}.`],
    inputsHash: stableHash(JSON.stringify(parsed.data)),
    usedFallback: false,
    createdAt: now.toISOString(),
  });
  await store.appendAudit(audit);

  return NextResponse.json({ dispatch: updated, audit }, { status: 200 });
});
