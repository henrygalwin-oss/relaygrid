import { NextResponse } from "next/server";
import { createId } from "@/lib/utils";
import { SupplierInputSchema, SupplierSchema } from "@/schemas/supplier";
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

const supplierLimiter = createLimiter({ maxPerMinute: 20 });

export const GET = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND", "DRIVER"]);
  const suppliers = await getStore().listSuppliers();
  if (session.role === "DRIVER") {
    return NextResponse.json(
      {
        suppliers: suppliers.map((s) => {
          const copy = { ...s };
          delete copy.phone;
          return copy;
        }),
      },
      { status: 200 }
    );
  }
  return NextResponse.json({ suppliers }, { status: 200 });
});

export const POST = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND"]);
  const rateCheck = supplierLimiter.check(`${getClientIp(req)}:${session.role}`);
  if (!rateCheck.allowed) {
    throw new HttpError(
      429,
      "Rate limit exceeded",
      "RATE_LIMITED",
      rateCheck.retryAfterSec
    );
  }

  const body = await parseJsonBody(req);
  const parsed = SupplierInputSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const now = new Date();
  const supplier = SupplierSchema.parse({
    id: parsed.data.id ?? createId("sup", now),
    name: parsed.data.name,
    type: parsed.data.type,
    location: parsed.data.location,
    stock: parsed.data.stock,
    verified: true,
    ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
    onboardedAt: now.toISOString(),
  });

  const store = getStore();
  const saved = await store.upsertSupplier(supplier);
  const snapshot = await getStateSnapshot(store);

  return NextResponse.json(
    {
      supplier: saved,
      suppliers: snapshot.suppliers,
      dispatches: snapshot.dispatches,
      hazard: snapshot.hazard,
      floodActive: snapshot.floodActive,
      mode: snapshot.mode,
    },
    { status: 201 }
  );
});
