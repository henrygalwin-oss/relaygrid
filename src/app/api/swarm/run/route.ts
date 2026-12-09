import { handle } from "@/services/auth.server";
import { handleRunSwarm } from "./handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handle((req) => handleRunSwarm(req));
