import { z } from "zod";
import { createId, round2 } from "@/lib/utils";
import {
  ReservationSchema,
  type FallbackRecord,
  type ManifestItem,
  type Reservation,
  type Sku,
} from "@/schemas/dispatch";
import type { Hazard } from "@/schemas/hazard";
import type { Shelter, Stock, Supplier } from "@/schemas/supplier";
import { AgentEventSchema, type AgentEvent } from "@/schemas/swarm";
import { haversineKm, pointInPolygon } from "@/services/geometry";
import type { Store } from "@/services/store";

export interface QuartermasterDeps {
  store: Store;
  now: () => Date;
}

export interface QuartermasterResult {
  output: Reservation[];
  primarySupplier: Supplier | null;
  event: AgentEvent;
  usedFallback: boolean;
}

interface SkuSpec {
  field: keyof Stock;
  sku: Sku;
  unit: string;
}

const SKU_SPECS: readonly SkuSpec[] = [
  { field: "water_litres", sku: "WATER", unit: "litres" },
  { field: "medicine_kits", sku: "MEDICINE", unit: "kits" },
  { field: "dry_ration_packs", sku: "RATIONS", unit: "packs" },
];

export async function runQuartermaster(
  input: { hazard: Hazard; shelter: Shelter; needs: Stock },
  deps: QuartermasterDeps
): Promise<QuartermasterResult> {
  const [allSuppliers] = await Promise.all([
    deps.store.listSuppliers(),
    deps.store.listVehicles(),
  ]);

  const floodedSkipped: FallbackRecord[] = [];
  const eligible: Array<{ supplier: Supplier; distanceKm: number }> = [];

  for (const supplier of allSuppliers) {
    if (!supplier.verified) {
      floodedSkipped.push({
        supplierId: supplier.id,
        supplierName: supplier.name,
        reason: "Supplier unverified",
      });
      continue;
    }
    if (pointInPolygon(supplier.location, input.hazard.polygon)) {
      floodedSkipped.push({
        supplierId: supplier.id,
        supplierName: supplier.name,
        reason: "Inside active flood hazard zone",
      });
      continue;
    }
    eligible.push({
      supplier,
      distanceKm: round2(haversineKm(supplier.location, input.shelter.location)),
    });
  }

  eligible.sort((a, b) => a.distanceKm - b.distanceKm);

  const reservationMap = new Map<
    string,
    {
      supplier: Supplier;
      distanceKm: number;
      items: ManifestItem[];
      fallbackFrom: FallbackRecord[];
    }
  >();

  let hadShortfall = false;

  for (const spec of SKU_SPECS) {
    let remaining = input.needs[spec.field];
    if (remaining <= 0) continue;

    const skippedForSku: FallbackRecord[] = [];

    for (const entry of eligible) {
      if (remaining <= 0) break;
      const available = entry.supplier.stock[spec.field];
      if (available <= 0) {
        skippedForSku.push({
          supplierId: entry.supplier.id,
          supplierName: entry.supplier.name,
          reason: `No ${spec.sku.toLowerCase()} stock available`,
        });
        continue;
      }

      const toTake = Math.min(available, remaining);
      const stockPatch: Partial<Stock> = { [spec.field]: toTake };
      const ok = await deps.store.reserveStock(entry.supplier.id, stockPatch);
      if (!ok) {
        skippedForSku.push({
          supplierId: entry.supplier.id,
          supplierName: entry.supplier.name,
          reason: `Concurrent stock depletion for ${spec.sku.toLowerCase()}`,
        });
        continue;
      }

      // Mirror local stock decrement so subsequent SKUs see accurate count
      entry.supplier.stock[spec.field] = available - toTake;
      remaining -= toTake;

      const existing = reservationMap.get(entry.supplier.id);
      if (existing) {
        existing.items.push({
          sku: spec.sku,
          quantity: toTake,
          unit: spec.unit,
        });
        for (const fb of skippedForSku) {
          if (
            !existing.fallbackFrom.some(
              (r) => r.supplierId === fb.supplierId && r.reason === fb.reason
            )
          ) {
            existing.fallbackFrom.push(fb);
          }
        }
      } else {
        reservationMap.set(entry.supplier.id, {
          supplier: entry.supplier,
          distanceKm: entry.distanceKm,
          items: [{ sku: spec.sku, quantity: toTake, unit: spec.unit }],
          fallbackFrom: [...skippedForSku],
        });
      }

      if (remaining > 0) {
        skippedForSku.push({
          supplierId: entry.supplier.id,
          supplierName: entry.supplier.name,
          reason: `Partial ${spec.sku.toLowerCase()} stock (${toTake} reserved; splitting remainder)`,
        });
      }
    }

    if (remaining > 0) {
      hadShortfall = true;
    }
  }

  const rawReservations: Reservation[] = Array.from(reservationMap.values())
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .map((entry, idx) => {
      const combinedFallbacks =
        idx === 0
          ? [...floodedSkipped, ...entry.fallbackFrom]
          : entry.fallbackFrom;
      return {
        supplierId: entry.supplier.id,
        supplierName: entry.supplier.name,
        items: entry.items,
        distanceKm: entry.distanceKm,
        ...(combinedFallbacks.length > 0
          ? { fallbackFrom: combinedFallbacks }
          : {}),
      };
    });

  const parsed = z.array(ReservationSchema).safeParse(rawReservations);
  const output = parsed.success ? parsed.data : [];

  const primarySupplier =
    output.length > 0
      ? (eligible.find((e) => e.supplier.id === output[0]?.supplierId)
          ?.supplier ?? null)
      : (eligible[0]?.supplier ?? null);

  const usedFallback = hadShortfall || output.length === 0;

  const event = AgentEventSchema.parse({
    id: createId("evt", deps.now()),
    agent: "QUARTERMASTER",
    status: usedFallback ? "FALLBACK" : "DONE",
    message: `Reserved supplies from ${output.length} dry supplier(s); excluded ${floodedSkipped.length} flooded/unverified.`.slice(
      0,
      200
    ),
    zodVerified: parsed.success,
    at: deps.now().toISOString(),
    meta: {
      reservedSuppliers: output.length,
      excludedSuppliers: floodedSkipped.length,
    },
  });

  return { output, primarySupplier, event, usedFallback };
}
