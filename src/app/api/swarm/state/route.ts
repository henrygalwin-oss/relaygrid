import { NextResponse } from "next/server";
import { SwarmStateResponseSchema } from "@/schemas/api";
import { handle, requireRole } from "@/services/auth.server";
import { getStore } from "@/services/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND", "DRIVER"]);
  const store = getStore();
  const [hazard, suppliers, shelters, vehicles, dispatches, audit, flood] =
    await Promise.all([
      store.getLatestHazard(),
      store.listSuppliers(),
      store.listShelters(),
      store.listVehicles(),
      store.listDispatches(),
      store.listAudit(),
      store.getFloodState(),
    ]);

  if (session.role === "DRIVER") {
    const ownDispatches =
      session.mode === "DEMO"
        ? dispatches.slice(0, 1)
        : dispatches.filter((d) => d.driverId === session.uid);

    const sanitizedSuppliers = suppliers.map((s) => {
      const copy = { ...s };
      delete copy.phone;
      return copy;
    });

    const allowedDispatchIds = new Set(ownDispatches.map((d) => d.id));
    const filteredAudit = audit
      .filter((a) => allowedDispatchIds.has(a.dispatchId))
      .map((a) => ({
        ...a,
        why: a.why.slice(0, 1),
      }));

    const payload = SwarmStateResponseSchema.parse({
      hazard,
      suppliers: sanitizedSuppliers,
      shelters,
      vehicles,
      dispatches: ownDispatches,
      audit: filteredAudit,
      flood,
    });
    return NextResponse.json(payload, { status: 200 });
  }

  const payload = SwarmStateResponseSchema.parse({
    hazard,
    suppliers,
    shelters,
    vehicles,
    dispatches,
    audit,
    flood,
  });

  return NextResponse.json(payload, { status: 200 });
});
