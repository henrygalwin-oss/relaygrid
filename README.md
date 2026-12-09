# RelayGrid — Autonomous Hyperlocal Civic-to-Relief Supply Chain Swarm

> **Live Demo:** https://relaygrid-zeta.vercel.app  
> **Target Domain:** B2G / NGO Emergency Supply Chain Logistics (Hyderabad Musi Flood Corridor)

RelayGrid solves the **Golden 6-Hour Gap** during urban flash floods. Instead of waiting 2–3 hours for distant central relief warehouses over flooded highways, RelayGrid mobilizes pre-registered local pharmacies, water depots, and kirana wholesalers into an autonomous emergency supply mesh powered by a **4-agent AI swarm**.

---

## 60-Second Jury Walkthrough

1. **Launch a Disaster Scenario:** Click **Trigger Flash Flood** (or select `Amberpet Surge` / `Malakpet Medical` in the top bar, or enter a natural-language directive like *"Send 400L water & 30 med kits to Amberpet"* in the left **Commander Input**).
2. **Watch the 4-Agent Swarm Execute:**
   - **Sentinel** detects the active flood corridor (`62 mm/hr`) and renders the hazard polygon.
   - **Quartermaster** excludes suppliers trapped inside the flood zone and locks dry inventory from safe nearby shops.
   - **Pathfinder** computes a **Multi-Hop Relay Route**: a heavy truck (`Safe Corridor`) delivers supplies to the dry perimeter (`DRY HANDOFF`), where a rescue boat (`Flood Insertion`) completes the final mile into the shelter.
   - **Dispatcher** builds the cargo manifest and **Gemini AI** decision rationale, pausing at `Pending Approval`.
3. **Inspect Cargo & AI Audit:** Open the **Cargo & Audit** tab in the right panel to verify allocated SKUs, Gemini reasoning bullets, and download the compliance report via **Export JSON**.
4. **Human-in-the-Loop & Field Driver Handoff:** Click **Approve Dispatch** (bottom right), switch the top-right toggle from **Command** to **Driver**, and click **Open Safe Route in Google Maps** to launch turn-by-turn field navigation.
5. **Accessibility & Resilience:** Toggle **HC** in the top-right bar for WCAG AAA High-Contrast mode, or press `?` for keyboard shortcuts.

---

## 4-Agent Swarm Architecture

| Agent | Role | Core Logic & Guardrails |
| :--- | :--- | :--- |
| **1. Sentinel** | Hazard & Weather Intelligence | Polls live Open-Meteo telemetry & flood polygons; triggers `CRITICAL` corridor alerts. |
| **2. Quartermaster** | Hyperlocal Inventory & Allocation | Filters out suppliers inside active flood polygons (`pointInPolygon`); reserves dry water, medicine, and rations. |
| **3. Pathfinder** | Hazard-Aware Multi-Hop Routing | Detects road-flood intersections (`pathIntersectsPolygon`) and splits routes into dry-trunk truck + flood-insertion boat legs. |
| **4. Dispatcher** | Manifest, Audit & HITL Control | Generates Gemini executive rationale validated against strict Zod schemas (with deterministic offline fallback) and enforces human approval. |

---

## Engineering, Security & Google Services

- **Google Services:** Gemini API (`@google/genai`) for structured dispatch summaries & audit reasoning; Google Maps URL deep links for multi-stop driver navigation; Firebase Auth + Firestore (`firestore.rules` & custom RBAC claims CLI in `scripts/setRole.mjs`).
- **Security & Anti-Hallucination:** Server-only API keys, CSP + security headers (`next.config.ts`), prompt-injection sanitization (`src/services/sanitize.ts`), per-IP rate limiting, strict Zod schema validation, and Role-Based Access Control (`Command` vs `Driver`).
- **Automated Testing:** 6 offline Vitest integration tests (`npm test`) covering multi-hop routing, flooded-supplier exclusion, Zod input validation, rate-limit fallback, RBAC state transitions, and sanitizer defenses.
- **Accessibility:** WCAG 2.1 AA compliant with an instant **WCAG AAA High-Contrast (`HC`)** mode, screen-reader live regions, hatched flood patterns, and 56px mobile driver touch targets (`docs/ACCESSIBILITY.md`).

---

## Local Setup

```bash
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY (optional; works offline in Demo Mode)
npm run dev                  # http://localhost:3000
npm test                     # Run Vitest verification suite
```
