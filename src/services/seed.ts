import type { FloodState } from "@/schemas/api";
import type { Shelter, Supplier, Vehicle } from "@/schemas/supplier";

/**
 * Realistic Hyderabad seed data for RelayGrid demo mode.
 * NOTE: All coordinates and business names are illustrative/approximate
 * fictional civic entities for hackathon demonstration.
 */
export interface SeedData {
  shelters: Shelter[];
  suppliers: Supplier[];
  vehicles: Vehicle[];
  flood: FloodState;
}

const SEED_TIME = "2026-12-09T06:00:00.000Z";

export function createSeedData(): SeedData {
  const shelters: Shelter[] = [
    {
      id: "shelter-chaderghat",
      name: "Chaderghat Relief Camp",
      location: { lat: 17.3733, lng: 78.4957 },
      capacity: 600,
      occupancy: 440,
      needs: {
        water_litres: 600,
        medicine_kits: 40,
        dry_ration_packs: 200,
      },
    },
    {
      id: "shelter-amberpet",
      name: "Amberpet Community Hall",
      location: { lat: 17.393, lng: 78.518 },
      capacity: 400,
      occupancy: 290,
      needs: {
        water_litres: 400,
        medicine_kits: 25,
        dry_ration_packs: 150,
      },
    },
    {
      id: "shelter-malakpet",
      name: "Malakpet Govt School",
      location: { lat: 17.3745, lng: 78.51 },
      capacity: 500,
      occupancy: 360,
      needs: {
        water_litres: 500,
        medicine_kits: 35,
        dry_ration_packs: 180,
      },
    },
  ];

  const suppliers: Supplier[] = [
    // Inside the Musi flash-flood polygon (filtered out by Quartermaster when flooded)
    {
      id: "sup-koti-pharma",
      name: "Koti Pharmacy Cluster",
      type: "PHARMACY",
      location: { lat: 17.385, lng: 78.4867 },
      stock: { water_litres: 300, medicine_kits: 90, dry_ration_packs: 60 },
      verified: true,
      phone: "+91-40-5550-0101",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-musi-water",
      name: "Musi Bank Water Works",
      type: "WATER_DEPOT",
      location: { lat: 17.378, lng: 78.495 },
      stock: { water_litres: 1800, medicine_kits: 0, dry_ration_packs: 40 },
      verified: true,
      phone: "+91-40-5550-0102",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-afzalgunj-kirana",
      name: "Afzalgunj Grain Traders",
      type: "KIRANA_WHOLESALE",
      location: { lat: 17.3785, lng: 78.481 },
      stock: { water_litres: 400, medicine_kits: 10, dry_ration_packs: 450 },
      verified: true,
      phone: "+91-40-5550-0103",
      onboardedAt: SEED_TIME,
    },
    // Outside flood zone — deliberately low stock on some SKUs to exercise fallback
    {
      id: "sup-nampally-pharma",
      name: "Deccan Care Pharmacy Nampally",
      type: "PHARMACY",
      location: { lat: 17.3917, lng: 78.4687 },
      stock: { water_litres: 50, medicine_kits: 15, dry_ration_packs: 20 },
      verified: true,
      phone: "+91-40-5550-0104",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-dilsukhnagar-water",
      name: "Sri Lakshmi Water Depot Dilsukhnagar",
      type: "WATER_DEPOT",
      location: { lat: 17.3688, lng: 78.5247 },
      stock: { water_litres: 1200, medicine_kits: 0, dry_ration_packs: 30 },
      verified: true,
      phone: "+91-40-5550-0105",
      onboardedAt: SEED_TIME,
    },
    // Outside flood zone — healthy inventory
    {
      id: "sup-himayatnagar-rx",
      name: "Himayatnagar Relief Pharmacy",
      type: "PHARMACY",
      location: { lat: 17.4025, lng: 78.484 },
      stock: { water_litres: 350, medicine_kits: 120, dry_ration_packs: 100 },
      verified: true,
      phone: "+91-40-5550-0106",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-kothapet-kirana",
      name: "Kothapet Kirana Wholesale",
      type: "KIRANA_WHOLESALE",
      location: { lat: 17.3659, lng: 78.5469 },
      stock: { water_litres: 450, medicine_kits: 15, dry_ration_packs: 600 },
      verified: true,
      phone: "+91-40-5550-0107",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-secunderabad-med",
      name: "Secunderabad Medico Hub",
      type: "PHARMACY",
      location: { lat: 17.4399, lng: 78.4983 },
      stock: { water_litres: 300, medicine_kits: 180, dry_ration_packs: 120 },
      verified: true,
      phone: "+91-40-5550-0108",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-uppal-aqua",
      name: "Uppal Aqua Depot",
      type: "WATER_DEPOT",
      location: { lat: 17.4058, lng: 78.5591 },
      stock: { water_litres: 2000, medicine_kits: 0, dry_ration_packs: 80 },
      verified: true,
      phone: "+91-40-5550-0109",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-tarnaka-mart",
      name: "Tarnaka Wholesale Mart",
      type: "KIRANA_WHOLESALE",
      location: { lat: 17.4286, lng: 78.5316 },
      stock: { water_litres: 700, medicine_kits: 45, dry_ration_packs: 800 },
      verified: true,
      phone: "+91-40-5550-0110",
      onboardedAt: SEED_TIME,
    },
    {
      id: "sup-attapur-water",
      name: "Attapur Water Depot",
      type: "WATER_DEPOT",
      location: { lat: 17.368, lng: 78.431 },
      stock: { water_litres: 1500, medicine_kits: 20, dry_ration_packs: 250 },
      verified: true,
      phone: "+91-40-5550-0111",
      onboardedAt: SEED_TIME,
    },
  ];

  const vehicles: Vehicle[] = [
    {
      id: "veh-ht-1",
      callsign: "HT-01 Deccan",
      class: "HEAVY_TRUCK",
      status: "AVAILABLE",
      location: { lat: 17.396, lng: 78.474 },
      driverId: "drv-01",
    },
    {
      id: "veh-ht-2",
      callsign: "HT-02 Dilsukhnagar",
      class: "HEAVY_TRUCK",
      status: "AVAILABLE",
      location: { lat: 17.369, lng: 78.532 },
      driverId: "drv-02",
    },
    {
      id: "veh-hc-1",
      callsign: "HC-01 Musi Rescue",
      class: "HIGH_CLEARANCE",
      status: "AVAILABLE",
      location: { lat: 17.394, lng: 78.504 },
      driverId: "drv-03",
    },
    {
      id: "veh-hc-2",
      callsign: "HC-02 Malakpet 4x4",
      class: "HIGH_CLEARANCE",
      status: "AVAILABLE",
      location: { lat: 17.364, lng: 78.516 },
      driverId: "drv-04",
    },
    {
      id: "veh-bt-1",
      callsign: "BT-01 Civic Skiff",
      class: "BOAT",
      status: "AVAILABLE",
      location: { lat: 17.382, lng: 78.525 },
      driverId: "drv-05",
    },
  ];

  const flood: FloodState = {
    active: false,
    updatedAt: SEED_TIME,
    updatedBy: "system-seed",
  };

  return { shelters, suppliers, vehicles, flood };
}
