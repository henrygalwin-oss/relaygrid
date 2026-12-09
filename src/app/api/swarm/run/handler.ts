import { NextResponse } from "next/server";
import {
  createDefaultDeps,
  runSwarm,
  type SwarmDeps,
} from "@/agents/orchestrator";
import { RunSwarmRequestSchema } from "@/schemas/api";
import type { SwarmRunResult } from "@/schemas/swarm";
import {
  getClientIp,
  HttpError,
  parseJsonBody,
  requireRole,
  validationErrorResponse,
} from "@/services/auth.server";
import { createLimiter } from "@/services/rateLimit";
import { getStateSnapshot } from "@/services/store";

const swarmLimiter = createLimiter({ maxPerMinute: 10 });

const DEDUP_WINDOW_MS = 1500;
let inFlightRun: Promise<SwarmRunResult> | null = null;
let lastRunCache: { result: SwarmRunResult; atMs: number } | null = null;

export function resetSwarmRunGuards(): void {
  swarmLimiter.reset();
  inFlightRun = null;
  lastRunCache = null;
}

export async function handleRunSwarm(
  req: Request,
  deps?: SwarmDeps
): Promise<Response> {
  const session = await requireRole(req, ["COMMAND"]);
  const rateCheck = swarmLimiter.check(`${getClientIp(req)}:${session.role}`);
  if (!rateCheck.allowed) {
    throw new HttpError(
      429,
      "Rate limit exceeded",
      "RATE_LIMITED",
      rateCheck.retryAfterSec
    );
  }

  const body = await parseJsonBody(req);
  const parsed = RunSwarmRequestSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const activeDeps = deps ?? createDefaultDeps();

  const buildResponse = async (result: SwarmRunResult): Promise<Response> => {
    const snapshot = await getStateSnapshot(activeDeps.store);
    return NextResponse.json(
      {
        ...result,
        suppliers: snapshot.suppliers,
        shelters: snapshot.shelters,
        vehicles: snapshot.vehicles,
        dispatches: snapshot.dispatches,
        flood: snapshot.flood,
        floodActive: snapshot.floodActive || parsed.data.simulate,
        mode: snapshot.mode,
      },
      { status: 200 }
    );
  };

  const nowMs = Date.now();
  if (lastRunCache && nowMs - lastRunCache.atMs < DEDUP_WINDOW_MS) {
    return buildResponse(lastRunCache.result);
  }

  if (inFlightRun) {
    const shared = await inFlightRun;
    return buildResponse(shared);
  }

  inFlightRun = runSwarm(parsed.data, activeDeps);
  try {
    const result = await inFlightRun;
    lastRunCache = { result, atMs: Date.now() };
    return buildResponse(result);
  } finally {
    inFlightRun = null;
  }
}
