import { NextResponse } from "next/server";
import { SwarmStateResponseSchema } from "@/schemas/api";
import { handle, requireRole } from "@/services/auth.server";
import { MemoryStore } from "@/services/memoryStore";
import { getStateSnapshot, getStore } from "@/services/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request): Promise<Response> => {
  const session = await requireRole(req, ["COMMAND", "DRIVER"]);

  let snapshot;
  try {
    snapshot = await getStateSnapshot(getStore());
  } catch (err: unknown) {
    console.error(
      "[RelayGrid /api/swarm/state] Store read failed; falling back to fresh MemoryStore:",
      err
    );
    snapshot = await getStateSnapshot(new MemoryStore());
  }

  if (session.role === "DRIVER") {
    const ownDispatches =
      session.mode === "DEMO"
        ? snapshot.dispatches.slice(0, 1)
        : snapshot.dispatches.filter((d) => d.driverId === session.uid);

    const sanitizedSuppliers = snapshot.suppliers.map((s) => {
      const copy = { ...s };
      delete copy.phone;
      return copy;
    });

    const allowedDispatchIds = new Set(ownDispatches.map((d) => d.id));
    const filteredAudit = snapshot.audit
      .filter((a) => allowedDispatchIds.has(a.dispatchId))
      .map((a) => ({
        ...a,
        why: a.why.slice(0, 1),
      }));

    const payload = SwarmStateResponseSchema.parse({
      hazard: snapshot.hazard,
      suppliers: sanitizedSuppliers,
      shelters: snapshot.shelters,
      vehicles: snapshot.vehicles,
      dispatches: ownDispatches,
      audit: filteredAudit,
      flood: snapshot.flood,
    });
    return NextResponse.json(
      { ...payload, floodActive: snapshot.floodActive, mode: snapshot.mode },
      { status: 200 }
    );
  }

  const payload = SwarmStateResponseSchema.parse({
    hazard: snapshot.hazard,
    suppliers: snapshot.suppliers,
    shelters: snapshot.shelters,
    vehicles: snapshot.vehicles,
    dispatches: snapshot.dispatches,
    audit: snapshot.audit,
    flood: snapshot.flood,
  });

  return NextResponse.json(
    { ...payload, floodActive: snapshot.floodActive, mode: snapshot.mode },
    { status: 200 }
  );
});
