import type { FloodState } from "@/schemas/api";
import type { AuditLog, Dispatch } from "@/schemas/dispatch";
import type { Hazard } from "@/schemas/hazard";
import type { Shelter, Stock, Supplier, Vehicle } from "@/schemas/supplier";
import { createSeedData } from "./seed";
import type { Store } from "./store";

const SUPPLIER_CACHE_TTL_MS = 30_000;

function cloneSupplier(s: Supplier): Supplier {
  return {
    ...s,
    location: { ...s.location },
    stock: { ...s.stock },
  };
}

export class MemoryStore implements Store {
  private suppliers = new Map<string, Supplier>();
  private shelters = new Map<string, Shelter>();
  private vehicles = new Map<string, Vehicle>();
  private dispatches = new Map<string, Dispatch>();
  private audits: AuditLog[] = [];
  private flood: FloodState;
  private latestHazard: Hazard | null = null;

  private supplierCache: { data: Supplier[]; expiresAt: number } | null = null;

  constructor() {
    const seed = createSeedData();
    for (const s of seed.suppliers) {
      this.suppliers.set(s.id, cloneSupplier(s));
    }
    for (const sh of seed.shelters) {
      this.shelters.set(sh.id, {
        ...sh,
        location: { ...sh.location },
        needs: { ...sh.needs },
      });
    }
    for (const v of seed.vehicles) {
      this.vehicles.set(v.id, { ...v, location: { ...v.location } });
    }
    this.flood = { ...seed.flood };
  }

  private invalidateSupplierCache(): void {
    this.supplierCache = null;
  }

  async listSuppliers(): Promise<Supplier[]> {
    const now = Date.now();
    if (this.supplierCache && this.supplierCache.expiresAt > now) {
      return this.supplierCache.data.map(cloneSupplier);
    }
    const list = Array.from(this.suppliers.values()).map(cloneSupplier);
    this.supplierCache = {
      data: list,
      expiresAt: now + SUPPLIER_CACHE_TTL_MS,
    };
    return list.map(cloneSupplier);
  }

  async upsertSupplier(supplier: Supplier): Promise<Supplier> {
    const copy = cloneSupplier(supplier);
    this.suppliers.set(copy.id, copy);
    this.invalidateSupplierCache();
    return cloneSupplier(copy);
  }

  async reserveStock(
    supplierId: string,
    stock: Partial<Stock>
  ): Promise<boolean> {
    const existing = this.suppliers.get(supplierId);
    if (!existing) return false;

    const reqWater = stock.water_litres ?? 0;
    const reqMed = stock.medicine_kits ?? 0;
    const reqRations = stock.dry_ration_packs ?? 0;

    if (reqWater < 0 || reqMed < 0 || reqRations < 0) return false;
    if (
      existing.stock.water_litres < reqWater ||
      existing.stock.medicine_kits < reqMed ||
      existing.stock.dry_ration_packs < reqRations
    ) {
      return false;
    }

    existing.stock = {
      water_litres: existing.stock.water_litres - reqWater,
      medicine_kits: existing.stock.medicine_kits - reqMed,
      dry_ration_packs: existing.stock.dry_ration_packs - reqRations,
    };
    this.invalidateSupplierCache();
    return true;
  }

  async releaseStock(
    supplierId: string,
    stock: Partial<Stock>
  ): Promise<void> {
    const existing = this.suppliers.get(supplierId);
    if (!existing) return;
    existing.stock = {
      water_litres: existing.stock.water_litres + Math.max(0, stock.water_litres ?? 0),
      medicine_kits:
        existing.stock.medicine_kits + Math.max(0, stock.medicine_kits ?? 0),
      dry_ration_packs:
        existing.stock.dry_ration_packs +
        Math.max(0, stock.dry_ration_packs ?? 0),
    };
    this.invalidateSupplierCache();
  }

  async listShelters(): Promise<Shelter[]> {
    return Array.from(this.shelters.values()).map((sh) => ({
      ...sh,
      location: { ...sh.location },
      needs: { ...sh.needs },
    }));
  }

  async listVehicles(): Promise<Vehicle[]> {
    return Array.from(this.vehicles.values()).map((v) => ({
      ...v,
      location: { ...v.location },
    }));
  }

  async updateVehicle(
    vehicleId: string,
    patch: Partial<Pick<Vehicle, "status" | "location">>
  ): Promise<Vehicle | null> {
    const existing = this.vehicles.get(vehicleId);
    if (!existing) return null;
    const updated: Vehicle = {
      ...existing,
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.location ? { location: { ...patch.location } } : {}),
    };
    this.vehicles.set(vehicleId, updated);
    return { ...updated, location: { ...updated.location } };
  }

  async saveDispatch(dispatch: Dispatch): Promise<Dispatch> {
    this.dispatches.set(dispatch.id, structuredClone(dispatch));
    return structuredClone(dispatch);
  }

  async updateDispatch(
    dispatchId: string,
    patch: Partial<Pick<Dispatch, "status" | "note">>
  ): Promise<Dispatch | null> {
    const existing = this.dispatches.get(dispatchId);
    if (!existing) return null;
    const updated: Dispatch = {
      ...existing,
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.note !== undefined ? { note: patch.note } : {}),
    };
    this.dispatches.set(dispatchId, structuredClone(updated));
    return structuredClone(updated);
  }

  async listDispatches(): Promise<Dispatch[]> {
    return Array.from(this.dispatches.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((d) => structuredClone(d));
  }

  async appendAudit(audit: AuditLog): Promise<AuditLog> {
    this.audits.unshift(structuredClone(audit));
    return structuredClone(audit);
  }

  async listAudit(): Promise<AuditLog[]> {
    return this.audits.map((a) => structuredClone(a));
  }

  async getFloodState(): Promise<FloodState> {
    return { ...this.flood };
  }

  async setFloodState(flood: FloodState): Promise<FloodState> {
    this.flood = { ...flood };
    return { ...this.flood };
  }

  async getLatestHazard(): Promise<Hazard | null> {
    return this.latestHazard ? structuredClone(this.latestHazard) : null;
  }

  async setLatestHazard(hazard: Hazard): Promise<Hazard> {
    this.latestHazard = structuredClone(hazard);
    return structuredClone(hazard);
  }
}
