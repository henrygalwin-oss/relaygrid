import { vi } from "vitest";
import type { SwarmDeps } from "@/agents/orchestrator";
import { round2 } from "@/lib/utils";
import type { LatLng, VehicleClass, Weather } from "@/schemas";
import { haversineKm } from "@/services/geometry";
import type { LlmClient, LlmGenerateParams } from "@/services/llm.server";
import { MemoryStore } from "@/services/memoryStore";
import type { RoutePath } from "@/services/routing";

export function createTestStore(): MemoryStore {
  return new MemoryStore();
}

export function fixedNow(): Date {
  return new Date("2026-12-09T07:00:00.000Z");
}

export async function stubWeather(): Promise<Weather> {
  return {
    tempC: 28,
    rainfallMmHr: 4.5,
    windKmh: 16,
    source: "OPEN_METEO",
    fetchedAt: fixedNow().toISOString(),
  };
}

export async function stubRouting(
  from: LatLng,
  to: LatLng,
  vehicleClass: VehicleClass
): Promise<RoutePath> {
  const steps = 12;
  const path: LatLng[] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    path.push({
      lat: Math.round((from.lat + (to.lat - from.lat) * t) * 1e6) / 1e6,
      lng: Math.round((from.lng + (to.lng - from.lng) * t) * 1e6) / 1e6,
    });
  }
  const distanceKm = round2(Math.max(0.2, haversineKm(from, to) * 1.25));
  const speedKmh = vehicleClass === "HEAVY_TRUCK" ? 28 : 14;
  const etaMin = round2(Math.max(2, (distanceKm / speedKmh) * 60));
  return {
    path,
    distanceKm,
    etaMin,
    source: "OSRM",
  };
}

export function createStubLlm(options: {
  mode: "ok" | "rate_limit" | "malformed";
}) {
  const spy = vi.fn(async (params: LlmGenerateParams): Promise<string> => {
    if (options.mode === "rate_limit") {
      const err = new Error("429 Too Many Requests") as Error & {
        status?: number;
      };
      err.status = 429;
      throw err;
    }
    if (options.mode === "malformed") {
      return "{not valid json";
    }
    if (params.prompt.toLowerCase().includes("rationale")) {
      return JSON.stringify({
        rationale:
          "Verified Musi corridor flash-flood hazard from deterministic telemetry.",
      });
    }
    return JSON.stringify({
      summary:
        "Verified multi-hop dispatch staged for command review in Hyderabad.",
      why: [
        "Musi corridor flood polygon triggered multi-hop relay.",
        "Dry verified suppliers reserved atomically.",
      ],
    });
  });

  const client: LlmClient = {
    generate: (params) => spy(params),
  };

  return { client, spy };
}

export function createTestDeps(
  overrides: Partial<SwarmDeps> = {}
): SwarmDeps {
  const { client } = createStubLlm({ mode: "ok" });
  return {
    store: createTestStore(),
    llm: client,
    weather: stubWeather,
    routing: stubRouting,
    now: fixedNow,
    llmRetryBaseMs: 0,
    llmRetryJitter: false,
    ...overrides,
  };
}
