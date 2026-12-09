import { z } from "zod";
import {
  HYDERABAD_FLASH_FLOOD_POLYGON,
  HYDERABAD_LOW_RISK_POLYGON,
  HYDERABAD_MODERATE_FLOOD_POLYGON,
} from "@/lib/constants";
import { createId } from "@/lib/utils";
import type { Weather } from "@/schemas/api";
import { toGeoJSON } from "@/schemas/geo";
import {
  HazardSchema,
  type Hazard,
  type HazardSource,
  type Severity,
} from "@/schemas/hazard";
import { AgentEventSchema, type AgentEvent } from "@/schemas/swarm";
import { generateStructured, type LlmClient } from "@/services/llm.server";
import type { Store } from "@/services/store";

export interface SentinelDeps {
  store: Store;
  llm: LlmClient | null;
  weather: () => Promise<Weather>;
  now: () => Date;
  llmRetryBaseMs?: number;
  llmRetryJitter?: boolean;
}

export interface SentinelResult {
  output: Hazard;
  event: AgentEvent;
  usedFallback: boolean;
}

const RationaleOutputSchema = z.object({
  rationale: z.string().min(1).max(280),
});

const RATIONALE_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    rationale: {
      type: "string",
      description:
        "One concise operational sentence (max 240 chars) explaining the flood hazard level from the provided weather telemetry.",
    },
  },
  required: ["rationale"],
};

export function deriveSeverity(rainfallMmHr: number): Severity {
  if (rainfallMmHr >= 50) return "CRITICAL";
  if (rainfallMmHr >= 30) return "SEVERE";
  if (rainfallMmHr >= 10) return "MODERATE";
  return "LOW";
}

export async function runSentinel(
  input: { simulate: boolean },
  deps: SentinelDeps
): Promise<SentinelResult> {
  const now = deps.now();
  const [weather, floodState] = await Promise.all([
    deps.weather(),
    deps.store.getFloodState(),
  ]);

  const isSimulatedFlood = input.simulate || floodState.active;

  let source: HazardSource;
  let rainfallMmHr: number;
  let windKmh: number;
  let polygon: { ring: Array<{ lat: number; lng: number }> };

  if (isSimulatedFlood) {
    source = "SIMULATION";
    rainfallMmHr = Math.max(weather.rainfallMmHr, 62);
    windKmh = Math.max(weather.windKmh, 38);
    polygon = HYDERABAD_FLASH_FLOOD_POLYGON;
  } else if (weather.rainfallMmHr >= 10) {
    source = "OPEN_METEO";
    rainfallMmHr = weather.rainfallMmHr;
    windKmh = weather.windKmh;
    polygon = HYDERABAD_MODERATE_FLOOD_POLYGON;
  } else {
    source = "OPEN_METEO";
    rainfallMmHr = weather.rainfallMmHr;
    windKmh = weather.windKmh;
    polygon = HYDERABAD_LOW_RISK_POLYGON;
  }

  let severity = deriveSeverity(rainfallMmHr);
  if (isSimulatedFlood && (severity === "LOW" || severity === "MODERATE")) {
    severity = "SEVERE";
  }

  const fallbackRationale = isSimulatedFlood
    ? `Flash-flood alert along Musi River corridor (Chaderghat-Amberpet): ${rainfallMmHr} mm/hr rainfall and ${windKmh} km/h wind; severity ${severity}.`
    : `Hyderabad live telemetry (${weather.source}): ${rainfallMmHr} mm/hr rainfall, ${windKmh} km/h wind, ${weather.tempC}C; hazard severity ${severity}.`;

  const llmResult = await generateStructured({
    fast: true,
    client: deps.llm,
    prompt:
      "Write a single concise civic-relief hazard rationale sentence (<=240 chars) strictly using the provided weather telemetry and severity.",
    untrustedData: {
      source,
      severity,
      rainfallMmHr,
      windKmh,
      tempC: weather.tempC,
      corridor: "Musi River (Chaderghat-Amberpet, Hyderabad)",
    },
    schema: RationaleOutputSchema,
    jsonSchema: RATIONALE_JSON_SCHEMA,
    fallback: () => ({ rationale: fallbackRationale.slice(0, 280) }),
    retryBaseMs: deps.llmRetryBaseMs,
    retryJitter: deps.llmRetryJitter,
  });

  const geojson = toGeoJSON(polygon, {
    severity,
    source,
    rainfallMmHr,
  });

  const candidate: Hazard = {
    id: createId("haz", now),
    source,
    severity,
    rainfallMmHr,
    windKmh,
    tempC: weather.tempC,
    polygon,
    geojson,
    generatedAt: now.toISOString(),
    rationale: llmResult.value.rationale.slice(0, 280),
  };

  const parsed = HazardSchema.safeParse(candidate);
  const output = parsed.success
    ? parsed.data
    : HazardSchema.parse({
        ...candidate,
        rationale: fallbackRationale.slice(0, 280),
      });

  await deps.store.setLatestHazard(output);

  const usedFallback = llmResult.usedFallback || weather.source === "FALLBACK";

  const event = AgentEventSchema.parse({
    id: createId("evt", deps.now()),
    agent: "SENTINEL",
    status: usedFallback ? "FALLBACK" : "DONE",
    message: `Hazard ${output.severity} (${output.source}, ${output.rainfallMmHr} mm/hr rainfall).`.slice(
      0,
      200
    ),
    zodVerified: parsed.success,
    at: deps.now().toISOString(),
    meta: {
      severity: output.severity,
      rainfallMmHr: output.rainfallMmHr,
      source: output.source,
    },
  });

  return { output, event, usedFallback };
}
