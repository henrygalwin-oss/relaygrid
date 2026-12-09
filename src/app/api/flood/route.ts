import { NextResponse } from "next/server";
import { FloodToggleRequestSchema } from "@/schemas/api";
import {
  getClientIp,
  handle,
  HttpError,
  parseJsonBody,
  requireRole,
  validationErrorResponse,
} from "@/services/auth.server";
import { createLimiter } from "@/services/rateLimit";
import { getStateSnapshot, getStore } from "@/services/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const floodLimiter = createLimiter({ maxPerMinute: 10 });

export const POST = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND"]);
  const rateCheck = floodLimiter.check(`${getClientIp(req)}:${session.role}`);
  if (!rateCheck.allowed) {
    throw new HttpError(
      429,
      "Rate limit exceeded",
      "RATE_LIMITED",
      rateCheck.retryAfterSec
    );
  }

  const body = await parseJsonBody(req);
  const parsed = FloodToggleRequestSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const store = getStore();
  const flood = await store.setFloodState({
    active: parsed.data.active,
    updatedAt: new Date().toISOString(),
    updatedBy: session.uid,
  });

  const snapshot = await getStateSnapshot(store);

  return NextResponse.json(
    {
      flood,
      suppliers: snapshot.suppliers,
      dispatches: snapshot.dispatches,
      hazard: snapshot.hazard,
      floodActive: flood.active,
      mode: snapshot.mode,
    },
    { status: 200 }
  );
});
