# RelayGrid

**Autonomous Hyperlocal Civic-to-Relief Supply Chain Swarm**

RelayGrid coordinates local pharmacies, water depots, and wholesale kirana stores around active urban flash floods (seeded for Hyderabad's Musi River corridor) to stage multi-hop relief dispatches faster than central government warehouses—with deterministic geometry, strict Zod verification, and mandatory human-in-the-loop (HITL) command approval.

## Architecture

```text
+-------------------------------------------------------------------------+
|                        NEXT.JS APP ROUTER (100vh)                       |
|  Command Workspace (Left Swarm Console | Leaflet Map | Right Inspector) |
|  Driver View (Mobile-first High-Contrast Checklist + Google Maps Links) |
+------------------------------------+------------------------------------+
                                     |  apiFetch (Bearer Token / Demo Role)
                                     v
+-------------------------------------------------------------------------+
|                    HARDENED API ROUTES (src/app/api)                    |
|  RBAC (auth.server) | 16KB Limit | Strict Zod | Per-IP Rate Limiter     |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                       4-AGENT SWARM ORCHESTRATOR                        |
|                                                                         |
|  [1. SENTINEL] -----> [2. QUARTERMASTER] -----> [3. PATHFINDER]         |
|  Open-Meteo +         Exclude flooded/          OSRM / Bezier +         |
|  Musi flood poly +    unverified depots;        findDryHandoffPoint()   |
|  Gemini rationale     atomic stock reserve      Leg1 Truck -> Leg2 Boat |
|                                                        |                |
|                                                        v                |
|                                                 [4. DISPATCHER]         |
|                                                 Nearest fleet, Maps URL |
|                                                 Gemini summary/why +    |
|                                                 PENDING_APPROVAL audit  |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|   Store Interface: FirestoreStore (Admin SDK) | MemoryStore (Demo Seed) |
+-------------------------------------------------------------------------+
```

## Google Services Used

- **Gemini API (`@google/genai`)**: Server-only structured JSON generation (`gemini-3.5-flash` / `gemini-3.5-flash-lite`) for hazard rationales and audit reasoning bullets, wrapped with prompt sanitization, 60s TTL cache, exponential backoff, 4s timeout, and deterministic fallbacks.
- **Firebase Auth & Cloud Firestore (`firebase`, `firebase-admin`)**: Optional production persistence and RBAC custom claims (`COMMAND` / `DRIVER`) backed by server-authoritative `firestore.rules`. Falls back seamlessly to an in-memory seeded Hyderabad store with zero env keys.
- **Google Maps Deep Links**: Turn-by-turn `https://www.google.com/maps/dir/?api=1&...` links generated for Leg 1 (dry trunk) and Leg 2 (handoff-to-shelter flood insertion) for one-tap field driver navigation.

> **Free-Tier Notes:** Runs 100% free in Demo Mode with zero API keys. With a free Gemini API key and Firebase Spark/Blaze free-tier project, all telemetry (Open-Meteo, OSRM) and Maps deep links incur zero cost.

## Environment Setup

Copy `.env.example` to `.env.local` (optional — demo mode works out of the box with no env vars):

```bash
cp .env.example .env.local
```

To assign Firebase Auth custom RBAC claims (`COMMAND` or `DRIVER`):

```bash
node scripts/setRole.mjs <firebase-uid> COMMAND
```

## Commands

```bash
npm run dev        # Start local dev server (http://localhost:3000)
npm run typecheck  # Strict TypeScript check (strict + noUncheckedIndexedAccess)
npm run lint       # ESLint check
npm test           # Run offline Vitest suite (< 5s, zero network)
npm run build      # Production Next.js build
```

## 30-Second Judge Demo Script

1. **Open `http://localhost:3000`** — boots straight into the Hyderabad live Command workspace.
2. **Click `Trigger Flash Flood`** — watch the red command-bar flash, Musi River hazard polygon fade-in, and the 4-agent pipeline (`SENTINEL -> QUARTERMASTER -> PATHFINDER -> DISPATCHER`) animate with staggered `ZOD VERIFIED` feed cards and KPI count-up.
3. **Inspect the Multi-Hop Route & Reasoning Card** — emerald Leg 1 (`HEAVY_TRUCK`) stops at the glowing amber `DRY HANDOFF` node outside the flood zone; amber Leg 2 (`BOAT` / `HIGH_CLEARANCE`) enters Chaderghat Relief Camp. Review *"Why This Decision Was Made"* in the right inspector.
4. **Click `Approve Dispatch`** — human-in-the-loop gate transitions dispatch from `PENDING_APPROVAL` to `EN_ROUTE` and logs an audit entry.
5. **Switch Role to `Driver`** (or press `2`) — view the ultra-high-contrast mobile field checklist and tap **`Open Safe Route in Google Maps`**.

## Security & Accessibility Summary

- **Secrets & CSP**: `GEMINI_API_KEY` and `FIREBASE_ADMIN_*` are strictly server-only (`import "server-only"`). Strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` are configured in `next.config.ts`.
- **Input & Prompt Defense**: Every API route enforces a 16KB body cap, strict Zod validation (`VALIDATION_FAILED`), per-IP rate limiting with `Retry-After`, and centralized prompt-injection sanitization (`src/services/sanitize.ts`).
- **Firestore Security Rules**: `firestore.rules` denies all client writes to `dispatches`, `auditLogs`, `vehicles`, `shelters`, and `system`, restricts `suppliers` creation to `COMMAND` with strict Hyderabad geofence validation, and enforces driver-scoped dispatch reads.
- **WCAG 2.1 AA + AAA High-Contrast**: Full keyboard navigation, `?` shortcuts modal, `role="status"` live announcer, `prefers-reduced-motion` support, and `data-contrast="high"` AAA mode with hatched flood polygon fill. See `docs/ACCESSIBILITY.md`.

## Dependency Audit & Honest Limitations

- Run `npm audit --omit=dev` to review transitive advisories (notably in `firebase-admin` / `@google-cloud/firestore` transitive gRPC/protobuf packages if present; keep dependencies updated before production deployment).
- **Limitations**: Seeded Hyderabad coordinates and supplier names are illustrative hackathon data; public OSRM routing is best-effort and falls back to deterministic Bezier geometry when unreachable; demo role headers (`x-relaygrid-role`) are intended only for `NEXT_PUBLIC_DEMO_MODE=true` / unconfigured local demos and are disabled when Firebase Admin is configured in production.
