import type { FloodState } from "@/schemas/api";
import type { AuditLog, Dispatch } from "@/schemas/dispatch";
import type { Hazard } from "@/schemas/hazard";
import type { Shelter, Stock, Supplier, Vehicle } from "@/schemas/supplier";
import { MemoryStore } from "./memoryStore";

export interface Store {
  listSuppliers(): Promise<Supplier[]>;
  upsertSupplier(supplier: Supplier): Promise<Supplier>;
  reserveStock(supplierId: string, stock: Partial<Stock>): Promise<boolean>;
  releaseStock(supplierId: string, stock: Partial<Stock>): Promise<void>;
  listShelters(): Promise<Shelter[]>;
  listVehicles(): Promise<Vehicle[]>;
  updateVehicle(
    vehicleId: string,
    patch: Partial<Pick<Vehicle, "status" | "location">>
  ): Promise<Vehicle | null>;
  saveDispatch(dispatch: Dispatch): Promise<Dispatch>;
  updateDispatch(
    dispatchId: string,
    patch: Partial<Pick<Dispatch, "status" | "note">>
  ): Promise<Dispatch | null>;
  listDispatches(): Promise<Dispatch[]>;
  appendAudit(audit: AuditLog): Promise<AuditLog>;
  listAudit(): Promise<AuditLog[]>;
  getFloodState(): Promise<FloodState>;
  setFloodState(flood: FloodState): Promise<FloodState>;
  getLatestHazard(): Promise<Hazard | null>;
  setLatestHazard(hazard: Hazard): Promise<Hazard>;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID &&
      process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );
}

const globalForStore = globalThis as unknown as {
  __relaygridStore?: Store;
};

export function getStore(): Store {
  if (globalForStore.__relaygridStore) {
    return globalForStore.__relaygridStore;
  }

  if (isFirebaseConfigured()) {
    try {
      // Lazy require so Vitest / demo-mode never pulls firebase-admin unless configured
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("./firestoreStore") as {
        FirestoreStore: new () => Store;
      };
      const store = new mod.FirestoreStore();
      globalForStore.__relaygridStore = store;
      return store;
    } catch {
      // Fallback safely to MemoryStore if Firestore init fails
    }
  }

  const mem = new MemoryStore();
  globalForStore.__relaygridStore = mem;
  return mem;
}
