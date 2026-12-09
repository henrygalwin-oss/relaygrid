import "server-only";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import type { FloodState } from "@/schemas/api";
import { FloodStateSchema } from "@/schemas/api";
import type { AuditLog, Dispatch } from "@/schemas/dispatch";
import { AuditLogSchema, DispatchSchema } from "@/schemas/dispatch";
import type { Hazard } from "@/schemas/hazard";
import { HazardSchema } from "@/schemas/hazard";
import type { Shelter, Stock, Supplier, Vehicle } from "@/schemas/supplier";
import {
  ShelterSchema,
  SupplierSchema,
  VehicleSchema,
} from "@/schemas/supplier";
import { createSeedData } from "./seed";
import type { Store } from "./store";

const SUPPLIER_CACHE_TTL_MS = 30_000;

function getAdminDb(): Firestore {
  if (getApps().length === 0) {
    const projectId = (
      process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.FIREBASE_PROJECT_ID
    )?.trim();
    const clientEmail = (
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL ??
      process.env.FIREBASE_CLIENT_EMAIL
    )?.trim();
    const privateKey = (
      process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? process.env.FIREBASE_PRIVATE_KEY
    )
      ?.trim()
      .replace(/\\n/g, "\n");

    if (projectId && clientEmail && privateKey) {
      initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
      });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
      initializeApp({
        credential: applicationDefault(),
      });
    } else {
      throw new Error("Missing Firebase Admin credentials");
    }
  }
  return getFirestore();
}

export class FirestoreStore implements Store {
  private db: Firestore;
  private seeded = false;
  private supplierCache: { data: Supplier[]; expiresAt: number } | null = null;

  constructor() {
    this.db = getAdminDb();
  }

  private async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    const snap = await this.db.collection("shelters").limit(1).get();
    if (!snap.empty) {
      this.seeded = true;
      return;
    }

    const seed = createSeedData();
    const batch = this.db.batch();
    for (const s of seed.suppliers) {
      batch.set(this.db.collection("suppliers").doc(s.id), s);
    }
    for (const sh of seed.shelters) {
      batch.set(this.db.collection("shelters").doc(sh.id), sh);
    }
    for (const v of seed.vehicles) {
      batch.set(this.db.collection("vehicles").doc(v.id), v);
    }
    batch.set(this.db.collection("system").doc("flood"), seed.flood);
    await batch.commit();
    this.seeded = true;
  }

  async listSuppliers(): Promise<Supplier[]> {
    await this.ensureSeeded();
    const now = Date.now();
    if (this.supplierCache && this.supplierCache.expiresAt > now) {
      return this.supplierCache.data.map((s) => structuredClone(s));
    }
    const snap = await this.db.collection("suppliers").get();
    const list: Supplier[] = [];
    for (const doc of snap.docs) {
      const parsed = SupplierSchema.safeParse(doc.data());
      if (parsed.success) list.push(parsed.data);
    }
    this.supplierCache = {
      data: list,
      expiresAt: now + SUPPLIER_CACHE_TTL_MS,
    };
    return list.map((s) => structuredClone(s));
  }

  async upsertSupplier(supplier: Supplier): Promise<Supplier> {
    await this.ensureSeeded();
    await this.db.collection("suppliers").doc(supplier.id).set(supplier);
    this.supplierCache = null;
    return structuredClone(supplier);
  }

  async reserveStock(
    supplierId: string,
    stock: Partial<Stock>
  ): Promise<boolean> {
    await this.ensureSeeded();
    const ref = this.db.collection("suppliers").doc(supplierId);
    const reserved = await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      const parsed = SupplierSchema.safeParse(snap.data());
      if (!parsed.success) return false;
      const cur = parsed.data.stock;

      const reqW = stock.water_litres ?? 0;
      const reqM = stock.medicine_kits ?? 0;
      const reqR = stock.dry_ration_packs ?? 0;

      if (
        cur.water_litres < reqW ||
        cur.medicine_kits < reqM ||
        cur.dry_ration_packs < reqR
      ) {
        return false;
      }

      tx.update(ref, {
        stock: {
          water_litres: cur.water_litres - reqW,
          medicine_kits: cur.medicine_kits - reqM,
          dry_ration_packs: cur.dry_ration_packs - reqR,
        },
      });
      return true;
    });
    if (reserved) {
      this.supplierCache = null;
    }
    return reserved;
  }

  async releaseStock(
    supplierId: string,
    stock: Partial<Stock>
  ): Promise<void> {
    await this.ensureSeeded();
    const ref = this.db.collection("suppliers").doc(supplierId);
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const parsed = SupplierSchema.safeParse(snap.data());
      if (!parsed.success) return;
      const cur = parsed.data.stock;
      tx.update(ref, {
        stock: {
          water_litres: cur.water_litres + Math.max(0, stock.water_litres ?? 0),
          medicine_kits:
            cur.medicine_kits + Math.max(0, stock.medicine_kits ?? 0),
          dry_ration_packs:
            cur.dry_ration_packs + Math.max(0, stock.dry_ration_packs ?? 0),
        },
      });
    });
    this.supplierCache = null;
  }

  async listShelters(): Promise<Shelter[]> {
    await this.ensureSeeded();
    const snap = await this.db.collection("shelters").get();
    const list: Shelter[] = [];
    for (const doc of snap.docs) {
      const parsed = ShelterSchema.safeParse(doc.data());
      if (parsed.success) list.push(parsed.data);
    }
    return list;
  }

  async listVehicles(): Promise<Vehicle[]> {
    await this.ensureSeeded();
    const snap = await this.db.collection("vehicles").get();
    const list: Vehicle[] = [];
    for (const doc of snap.docs) {
      const parsed = VehicleSchema.safeParse(doc.data());
      if (parsed.success) list.push(parsed.data);
    }
    return list;
  }

  async updateVehicle(
    vehicleId: string,
    patch: Partial<Pick<Vehicle, "status" | "location">>
  ): Promise<Vehicle | null> {
    await this.ensureSeeded();
    const ref = this.db.collection("vehicles").doc(vehicleId);
    const snap = await ref.get();
    if (!snap.exists) return null;
    await ref.update(patch);
    const after = await ref.get();
    const parsed = VehicleSchema.safeParse(after.data());
    return parsed.success ? parsed.data : null;
  }

  async saveDispatch(dispatch: Dispatch): Promise<Dispatch> {
    await this.ensureSeeded();
    await this.db.collection("dispatches").doc(dispatch.id).set(dispatch);
    return structuredClone(dispatch);
  }

  async updateDispatch(
    dispatchId: string,
    patch: Partial<Pick<Dispatch, "status" | "note">>
  ): Promise<Dispatch | null> {
    await this.ensureSeeded();
    const ref = this.db.collection("dispatches").doc(dispatchId);
    const snap = await ref.get();
    if (!snap.exists) return null;
    await ref.update(patch);
    const after = await ref.get();
    const parsed = DispatchSchema.safeParse(after.data());
    return parsed.success ? parsed.data : null;
  }

  async listDispatches(): Promise<Dispatch[]> {
    await this.ensureSeeded();
    const snap = await this.db
      .collection("dispatches")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    const list: Dispatch[] = [];
    for (const doc of snap.docs) {
      const parsed = DispatchSchema.safeParse(doc.data());
      if (parsed.success) list.push(parsed.data);
    }
    return list;
  }

  async appendAudit(audit: AuditLog): Promise<AuditLog> {
    await this.ensureSeeded();
    await this.db.collection("auditLogs").doc(audit.id).set(audit);
    return structuredClone(audit);
  }

  async listAudit(): Promise<AuditLog[]> {
    await this.ensureSeeded();
    const snap = await this.db
      .collection("auditLogs")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    const list: AuditLog[] = [];
    for (const doc of snap.docs) {
      const parsed = AuditLogSchema.safeParse(doc.data());
      if (parsed.success) list.push(parsed.data);
    }
    return list;
  }

  async getFloodState(): Promise<FloodState> {
    await this.ensureSeeded();
    const snap = await this.db.collection("system").doc("flood").get();
    const parsed = FloodStateSchema.safeParse(snap.data());
    if (parsed.success) return parsed.data;
    return { active: false, updatedAt: new Date().toISOString() };
  }

  async setFloodState(flood: FloodState): Promise<FloodState> {
    await this.ensureSeeded();
    await this.db.collection("system").doc("flood").set(flood);
    return { ...flood };
  }

  async getLatestHazard(): Promise<Hazard | null> {
    await this.ensureSeeded();
    const snap = await this.db.collection("system").doc("hazard").get();
    if (!snap.exists) return null;
    const parsed = HazardSchema.safeParse(snap.data());
    return parsed.success ? parsed.data : null;
  }

  async setLatestHazard(hazard: Hazard): Promise<Hazard> {
    await this.ensureSeeded();
    await this.db.collection("system").doc("hazard").set(hazard);
    return structuredClone(hazard);
  }
}
