import { NextResponse } from "next/server";
import { createId, stableHash } from "@/lib/utils";
import { ApproveRequestSchema } from "@/schemas/api";
import { AuditLogSchema } from "@/schemas/dispatch";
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
import { getStateSnapshot, getStore } from "@/services/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const approveLimiter = createLimiter({ maxPerMinute: 20 });

export const POST = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND"]);
  const rateCheck = approveLimiter.check(`${getClientIp(req)}:${session.role}`);
  if (!rateCheck.allowed) {
    throw new HttpError(
      429,
      "Rate limit exceeded",
      "RATE_LIMITED",
      rateCheck.retryAfterSec
    );
  }

  const body = await parseJsonBody(req);
  const parsed = ApproveRequestSchema.safeParse(body);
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

  const nextStatus =
    parsed.data.decision === "APPROVE" ? "EN_ROUTE" : "OVERRIDDEN";
  if (!canTransition(existing.status, nextStatus, session.role)) {
    throw new HttpError(
      409,
      `Invalid status transition from ${existing.status} to ${nextStatus}`,
      "INVALID_TRANSITION"
    );
  }

  const updated = await store.updateDispatch(parsed.data.dispatchId, {
    status: nextStatus,
    ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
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
    agent: "HUMAN_COMMAND",
    decision:
      parsed.data.decision === "APPROVE"
        ? `Approved by ${session.uid} -> EN_ROUTE`
        : `Overridden by ${session.uid} -> OVERRIDDEN`,
    why: [
      `Human-in-the-loop ${parsed.data.decision} recorded by ${session.uid}.`,
      ...(parsed.data.note ? [`Operator note: ${parsed.data.note}`] : []),
    ],
    inputsHash: stableHash(JSON.stringify(parsed.data)),
    usedFallback: false,
    createdAt: now.toISOString(),
  });
  await store.appendAudit(audit);
  const snapshot = await getStateSnapshot(store);

  return NextResponse.json(
    {
      dispatch: updated,
      audit,
      suppliers: snapshot.suppliers,
      dispatches: snapshot.dispatches,
      hazard: snapshot.hazard,
      floodActive: snapshot.floodActive,
      mode: snapshot.mode,
    },
    { status: 200 }
  );
});
