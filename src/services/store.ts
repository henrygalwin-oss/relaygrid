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

export interface StoreSnapshot {
  hazard: Hazard | null;
  suppliers: Supplier[];
  shelters: Shelter[];
  vehicles: Vehicle[];
  dispatches: Dispatch[];
  audit: AuditLog[];
  flood: FloodState;
  floodActive: boolean;
  mode: "FIRESTORE" | "DEMO_MEMORY";
}

function nonEmpty(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

export function isFirebaseConfigured(): boolean {
  const hasExplicitCreds =
    nonEmpty(
      process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.FIREBASE_PROJECT_ID
    ) &&
    nonEmpty(
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL ??
        process.env.FIREBASE_CLIENT_EMAIL
    ) &&
    nonEmpty(
      process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? process.env.FIREBASE_PRIVATE_KEY
    );

  const hasAdc = nonEmpty(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  return hasExplicitCreds || hasAdc;
}

const globalForStore = globalThis as unknown as {
  __relaygridStore?: Store;
  __relaygridStoreMode?: "FIRESTORE" | "DEMO_MEMORY";
};

export function getStore(): Store {
  if (globalForStore.__relaygridStore) {
    return globalForStore.__relaygridStore;
  }

  if (isFirebaseConfigured()) {
    try {
      // Lazy require so Vitest / Vercel demo-mode never pulls firebase-admin unless configured
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("./firestoreStore") as {
        FirestoreStore: new () => Store;
      };
      const store = new mod.FirestoreStore();
      globalForStore.__relaygridStore = store;
      globalForStore.__relaygridStoreMode = "FIRESTORE";
      return store;
    } catch (err: unknown) {
      console.error(
        "[RelayGrid Store] Firestore initialization failed; falling back to MemoryStore:",
        err
      );
    }
  }

  const mem = new MemoryStore();
  globalForStore.__relaygridStore = mem;
  globalForStore.__relaygridStoreMode = "DEMO_MEMORY";
  return mem;
}

export function getStoreMode(): "FIRESTORE" | "DEMO_MEMORY" {
  return globalForStore.__relaygridStoreMode ?? "DEMO_MEMORY";
}

export async function getStateSnapshot(
  store: Store = getStore()
): Promise<StoreSnapshot> {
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

  return {
    hazard,
    suppliers,
    shelters,
    vehicles,
    dispatches,
    audit,
    flood,
    floodActive: flood.active,
    mode: getStoreMode(),
  };
}
