import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { RoleSchema, type Role } from "./rbac";

export type { Role };

export interface Session {
  role: Role;
  uid: string;
  mode: "FIREBASE" | "DEMO";
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSec?: number;

  constructor(
    status: number,
    message: string,
    code?: string,
    retryAfterSec?: number
  ) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code =
      code ??
      (status === 401
        ? "UNAUTHORIZED"
        : status === 403
          ? "FORBIDDEN"
          : status === 413
            ? "PAYLOAD_TOO_LARGE"
            : status === 429
              ? "RATE_LIMITED"
              : "BAD_REQUEST");
    this.retryAfterSec = retryAfterSec;
  }
}

export const MAX_BODY_BYTES = 16 * 1024;

function nonEmpty(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function getFirebaseAdminEnv(): {
  projectId: string | null;
  clientEmail: string | null;
  privateKey: string | null;
  googleAppCreds: string | null;
} {
  return {
    projectId: nonEmpty(
      process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.FIREBASE_PROJECT_ID
    ),
    clientEmail: nonEmpty(
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL ??
        process.env.FIREBASE_CLIENT_EMAIL
    ),
    privateKey: nonEmpty(
      process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? process.env.FIREBASE_PRIVATE_KEY
    ),
    googleAppCreds: nonEmpty(process.env.GOOGLE_APPLICATION_CREDENTIALS),
  };
}

export function isFirebaseAdminConfigured(): boolean {
  const env = getFirebaseAdminEnv();
  return Boolean(
    (env.projectId && env.clientEmail && env.privateKey) || env.googleAppCreds
  );
}

export function isDemoModeAllowed(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return true;
  // Allow demo mode even in NODE_ENV=production whenever Firebase Admin is not configured
  return !isFirebaseAdminConfigured();
}

export async function getSession(req: Request): Promise<Session | null> {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    if (!isFirebaseAdminConfigured()) {
      return null;
    }
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) return null;
    try {
      const [{ applicationDefault, cert, getApps, initializeApp }, { getAuth }] =
        await Promise.all([
          import("firebase-admin/app"),
          import("firebase-admin/auth"),
        ]);

      if (getApps().length === 0) {
        const env = getFirebaseAdminEnv();
        if (env.projectId && env.clientEmail && env.privateKey) {
          initializeApp({
            credential: cert({
              projectId: env.projectId,
              clientEmail: env.clientEmail,
              privateKey: env.privateKey.replace(/\\n/g, "\n"),
            }),
          });
        } else {
          initializeApp({ credential: applicationDefault() });
        }
      }
      const decoded = await getAuth().verifyIdToken(token);
      const parsedRole = RoleSchema.safeParse(decoded["role"]);
      return {
        role: parsedRole.success ? parsedRole.data : "DRIVER",
        uid: decoded.uid,
        mode: "FIREBASE",
      };
    } catch (err: unknown) {
      console.error("[RelayGrid Auth] Firebase token verification failed:", err);
      return null;
    }
  }

  if (isDemoModeAllowed()) {
    const rawHeader = req.headers.get("x-relaygrid-role")?.toUpperCase();
    if (rawHeader) {
      const parsed = RoleSchema.safeParse(rawHeader);
      if (!parsed.success) {
        return null;
      }
      return {
        role: parsed.data,
        uid: `demo-${parsed.data.toLowerCase()}`,
        mode: "DEMO",
      };
    }
    return {
      role: "COMMAND",
      uid: "demo-command",
      mode: "DEMO",
    };
  }

  return null;
}

export async function requireRole(
  req: Request,
  roles: readonly Role[]
): Promise<Session> {
  const session = await getSession(req);
  if (!session) {
    throw new HttpError(401, "Authentication required", "UNAUTHORIZED");
  }
  if (!roles.includes(session.role)) {
    throw new HttpError(403, "Forbidden: insufficient role", "FORBIDDEN");
  }
  return session;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export async function parseJsonBody(
  req: Request,
  maxBytes = MAX_BODY_BYTES
): Promise<unknown> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new HttpError(
        413,
        "Request body exceeds 16KB limit",
        "PAYLOAD_TOO_LARGE"
      );
    }
  }

  const rawText = await req.text();
  if (new TextEncoder().encode(rawText).length > maxBytes) {
    throw new HttpError(
      413,
      "Request body exceeds 16KB limit",
      "PAYLOAD_TOO_LARGE"
    );
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw new HttpError(400, "Malformed JSON payload", "INVALID_JSON");
  }
}

export function validationErrorResponse(error: z.ZodError): Response {
  const issues = error.issues.slice(0, 8).map((i) => ({
    path: i.path.join("."),
    message: i.message,
  }));
  return NextResponse.json(
    { error: "VALIDATION_FAILED", issues },
    { status: 400 }
  );
}

export function handle(
  routeFn: (req: Request) => Promise<Response>
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    try {
      return await routeFn(req);
    } catch (err: unknown) {
      if (err instanceof HttpError) {
        const headers: HeadersInit = err.retryAfterSec
          ? { "Retry-After": String(err.retryAfterSec) }
          : {};
        return NextResponse.json(
          {
            error: err.code,
            message: err.message,
            ...(err.retryAfterSec ? { retryAfterSec: err.retryAfterSec } : {}),
          },
          { status: err.status, headers }
        );
      }
      console.error("[RelayGrid API] Unhandled route error:", err);
      return NextResponse.json(
        { error: "INTERNAL_ERROR", message: "Unexpected server error" },
        { status: 500 }
      );
    }
  };
}
