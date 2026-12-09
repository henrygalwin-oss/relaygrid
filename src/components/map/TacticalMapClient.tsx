"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Waves, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSwarm } from "@/components/providers/SwarmProvider";
import { Button } from "@/components/ui/Button";
import { HYDERABAD_CENTER } from "@/lib/constants";
import type { LatLng } from "@/schemas";
import { MapHudDock } from "./MapHudDock";
import {
  createCentroidLabelIcon,
  createHandoffIcon,
  createShelterIcon,
  createSupplierIcon,
  createVehicleIcon,
} from "./mapIcons";

function computeBearing(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLng = (b.lng - a.lng) * rad;
  const y = Math.sin(dLng) * Math.cos(b.lat * rad);
  const x =
    Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function interpolatePath(
  path: readonly LatLng[],
  t: number
): { pos: LatLng; bearing: number } {
  if (path.length === 0) {
    return { pos: HYDERABAD_CENTER, bearing: 0 };
  }
  if (path.length === 1) {
    return { pos: path[0] ?? HYDERABAD_CENTER, bearing: 0 };
  }
  const scaled = Math.max(0, Math.min(0.9999, t)) * (path.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const p1 = path[idx] ?? path[0] ?? HYDERABAD_CENTER;
  const p2 = path[idx + 1] ?? p1;
  return {
    pos: {
      lat: p1.lat + (p2.lat - p1.lat) * frac,
      lng: p1.lng + (p2.lng - p1.lng) * frac,
    },
    bearing: computeBearing(p1, p2),
  };
}

export default function TacticalMapClient() {
  const { state, setPickedCoord, runSwarm } = useSwarm();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    flood: L.LayerGroup;
    suppliers: L.LayerGroup;
    shelters: L.LayerGroup;
    relays: L.LayerGroup;
    vehicles: L.LayerGroup;
  } | null>(null);

  const [cursorCoord, setCursorCoord] = useState<LatLng>(HYDERABAD_CENTER);
  const [standbyDismissed, setStandbyDismissed] = useState(false);
  const lastMoveRef = useRef<number>(0);
  const pickModeRef = useRef<boolean>(false);

  useEffect(() => {
    pickModeRef.current = state.pickMode;
  }, [state.pickMode]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [HYDERABAD_CENTER.lat, HYDERABAD_CENTER.lng],
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: false,
      keyboard: true,
    });

    // Inject SVG hatch pattern for AAA high-contrast flood polygon fill
    const overlayPane = map.getPanes().overlayPane;
    const svgDefs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svgDefs.setAttribute("width", "0");
    svgDefs.setAttribute("height", "0");
    svgDefs.setAttribute("aria-hidden", "true");
    svgDefs.style.position = "absolute";
    svgDefs.innerHTML =
      '<defs><pattern id="rg-flood-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#FF6B6B" stroke-width="2.5"/></pattern></defs>';
    overlayPane.appendChild(svgDefs);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);
    L.control.attribution({ position: "bottomright", prefix: false }).addTo(map);

    const groups = {
      flood: L.layerGroup().addTo(map),
      suppliers: L.layerGroup().addTo(map),
      shelters: L.layerGroup().addTo(map),
      relays: L.layerGroup().addTo(map),
      vehicles: L.layerGroup().addTo(map),
    };

    map.on("mousemove", (e: L.LeafletMouseEvent) => {
      const now = performance.now();
      if (now - lastMoveRef.current < 80) return;
      lastMoveRef.current = now;
      setCursorCoord({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (pickModeRef.current) {
        setPickedCoord({
          lat: Math.round(e.latlng.lat * 10000) / 10000,
          lng: Math.round(e.latlng.lng * 10000) / 10000,
        });
      }
    });

    mapRef.current = map;
    layersRef.current = groups;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, [setPickedCoord]);

  // Render Flood Polygon layer
  useEffect(() => {
    const groups = layersRef.current;
    if (!groups) return;
    groups.flood.clearLayers();

    if (!state.layers.flood || !state.hazard) return;
    if (!state.floodActive && state.hazard.severity === "LOW") return;

    const ring = state.hazard.polygon.ring.map(
      (pt): [number, number] => [pt.lat, pt.lng]
    );
    const poly = L.polygon(ring, {
      color: "#E5484D",
      weight: 1.5,
      dashArray: "6 4",
      fillColor: "#E5484D",
      fillOpacity: 0.18,
      className: "rg-flood-polygon",
    });
    poly.addTo(groups.flood);

    const latSum = state.hazard.polygon.ring.reduce((s, p) => s + p.lat, 0);
    const lngSum = state.hazard.polygon.ring.reduce((s, p) => s + p.lng, 0);
    const count = Math.max(1, state.hazard.polygon.ring.length);
    const labelText = `HAZARD ZONE · ${state.hazard.severity} · ${state.hazard.rainfallMmHr} mm/hr`;

    L.marker([latSum / count, lngSum / count], {
      icon: createCentroidLabelIcon(labelText),
      interactive: false,
    }).addTo(groups.flood);
  }, [state.hazard, state.floodActive, state.layers.flood]);

  // Render Shelters
  useEffect(() => {
    const groups = layersRef.current;
    if (!groups) return;
    groups.shelters.clearLayers();

    for (const shelter of state.shelters) {
      const marker = L.marker([shelter.location.lat, shelter.location.lng], {
        icon: createShelterIcon(),
        title: `Shelter: ${shelter.name}`,
        alt: `Shelter ${shelter.name}`,
        keyboard: true,
      });
      marker.bindTooltip(
        `${shelter.name.toUpperCase()} · ${shelter.occupancy}/${shelter.capacity}`,
        { className: "rg-map-tooltip", direction: "top", offset: [0, -14] }
      );
      marker.addTo(groups.shelters);
    }
  }, [state.shelters]);

  // Render Suppliers
  useEffect(() => {
    const groups = layersRef.current;
    if (!groups) return;
    groups.suppliers.clearLayers();

    const lockedIds = new Set(state.reservations.map((r) => r.supplierId));
    const activeDispatch =
      state.dispatches.find((d) => d.id === state.selectedDispatchId) ??
      state.dispatches[0];
    if (activeDispatch) lockedIds.add(activeDispatch.supplierId);

    for (const sup of state.suppliers) {
      if (sup.type === "PHARMACY" && !state.layers.pharmacies) continue;
      if (sup.type === "WATER_DEPOT" && !state.layers.water) continue;

      const isLocked = lockedIds.has(sup.id);
      const isBurst = sup.id === state.recentlyOnboardedId;

      const marker = L.marker([sup.location.lat, sup.location.lng], {
        icon: createSupplierIcon(sup.type, isLocked, isBurst),
        title: `${sup.name} (${sup.type})`,
        alt: `${sup.name} supplier marker`,
        keyboard: true,
      });
      marker.bindTooltip(
        `${sup.name} · W:${sup.stock.water_litres} M:${sup.stock.medicine_kits} R:${sup.stock.dry_ration_packs}${isLocked ? " · LOCKED" : ""}`,
        { className: "rg-map-tooltip", direction: "top", offset: [0, -12] }
      );
      marker.addTo(groups.suppliers);
    }
  }, [
    state.suppliers,
    state.reservations,
    state.dispatches,
    state.selectedDispatchId,
    state.layers.pharmacies,
    state.layers.water,
    state.recentlyOnboardedId,
  ]);

  // Render Relay Routes + Glowing Handoff + Animated Vehicles
  useEffect(() => {
    const groups = layersRef.current;
    const map = mapRef.current;
    if (!groups || !map) return;

    groups.relays.clearLayers();
    groups.vehicles.clearLayers();

    const activeDispatch =
      state.dispatches.find((d) => d.id === state.selectedDispatchId) ??
      state.dispatches[0] ??
      null;

    if (!state.layers.relays || !activeDispatch) return;

    const boundsCoords: Array<[number, number]> = [];
    const leg1 = activeDispatch.plan.legs[0];
    const leg2 = activeDispatch.plan.legs[1];

    if (leg1) {
      const coords = leg1.path.map((p): [number, number] => [p.lat, p.lng]);
      boundsCoords.push(...coords);
      L.polyline(coords, {
        color: "#30A46C",
        weight: 3,
        dashArray: "5 9",
        opacity: 0.95,
        className: "rg-route-leg1",
      }).addTo(groups.relays);
    }

    if (leg2) {
      const coords = leg2.path.map((p): [number, number] => [p.lat, p.lng]);
      boundsCoords.push(...coords);
      L.polyline(coords, {
        color: "#E5A93C",
        weight: 3,
        dashArray: "5 9",
        opacity: 0.95,
        className: "rg-route-leg2",
      }).addTo(groups.relays);
    }

    if (activeDispatch.plan.handoffPoint) {
      const hp = activeDispatch.plan.handoffPoint;
      boundsCoords.push([hp.lat, hp.lng]);
      const hMarker = L.marker([hp.lat, hp.lng], {
        icon: createHandoffIcon(),
        title: `Dry Handoff (${hp.lat.toFixed(4)}, ${hp.lng.toFixed(4)})`,
        alt: "Dry handoff transfer node",
        keyboard: true,
      });
      hMarker
        .bindTooltip(
          `<span class="whitespace-nowrap">DRY HANDOFF · ${hp.lat.toFixed(2)}, ${hp.lng.toFixed(2)}</span>`,
          {
            permanent: true,
            className: "rg-map-tooltip whitespace-nowrap",
            direction: "top",
            offset: [0, -12],
          }
        )
        .addTo(groups.relays);
    }

    if (boundsCoords.length >= 2) {
      map.flyToBounds(L.latLngBounds(boundsCoords), {
        padding: [64, 64],
        duration: 1.2,
      });
    }

    // Animated moving vehicles along legs (14s loop)
    const shouldAnimate =
      (activeDispatch.status === "EN_ROUTE" ||
        activeDispatch.status === "PENDING_APPROVAL") &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!shouldAnimate) return;

    const v1Marker = leg1
      ? L.marker([leg1.from.lat, leg1.from.lng], {
          icon: createVehicleIcon(0, "#30A46C"),
          interactive: false,
        }).addTo(groups.vehicles)
      : null;

    const v2Marker = leg2
      ? L.marker([leg2.from.lat, leg2.from.lng], {
          icon: createVehicleIcon(0, "#E5A93C"),
          interactive: false,
        }).addTo(groups.vehicles)
      : null;

    let rafId = 0;
    const start = performance.now();
    const loopMs = 14_000;

    const tick = (now: number) => {
      const progress = ((now - start) % loopMs) / loopMs;
      if (leg1 && v1Marker) {
        const s1 = interpolatePath(leg1.path, progress);
        v1Marker.setLatLng([s1.pos.lat, s1.pos.lng]);
        v1Marker.setIcon(createVehicleIcon(s1.bearing, "#30A46C"));
      }
      if (leg2 && v2Marker) {
        const s2 = interpolatePath(leg2.path, (progress + 0.5) % 1);
        v2Marker.setLatLng([s2.pos.lat, s2.pos.lng]);
        v2Marker.setIcon(createVehicleIcon(s2.bearing, "#E5A93C"));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.dispatches, state.selectedDispatchId, state.layers.relays]);

  // Fly to focused supplier coordinate
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !state.focusTarget) return;
    map.flyTo([state.focusTarget.lat, state.focusTarget.lng], 14, {
      duration: 0.9,
    });
  }, [state.focusTarget]);

  return (
    <div
      id="tactical-map"
      tabIndex={-1}
      className="relative h-full w-full overflow-hidden bg-[var(--canvas)]"
    >
      <a href="#dispatch-inspector" className="skip-link">
        Skip map
      </a>
      <div
        ref={containerRef}
        tabIndex={0}
        aria-label="Tactical map"
        className={`h-full w-full ${state.pickMode ? "cursor-crosshair" : ""}`}
      />

      {/* Top-left cursor coordinates & scale indicator */}
      <div className="panel-highlight pointer-events-none absolute top-3 left-3 z-[1000] flex items-center gap-2.5 rounded-md border border-[var(--border)] bg-[#11141A]/85 px-2.5 py-1.5 backdrop-blur-md">
        <span className="mono text-[10px] text-[var(--text)]">
          {cursorCoord.lat.toFixed(4)}°N, {cursorCoord.lng.toFixed(4)}°E
        </span>
        <span
          aria-hidden="true"
          className="h-3 w-[1px] bg-[var(--border)]"
        />
        <span className="mono text-[10px] text-[var(--muted)]">
          GRID 2.0 KM
        </span>
      </div>

      {state.pickMode ? (
        <div className="pointer-events-none absolute top-14 left-3 z-[1000] rounded-md border border-[var(--warn)] bg-[#11141A]/95 px-2.5 py-1.5">
          <span className="mono text-[10px] uppercase tracking-[0.06em] text-[var(--warn)]">
            CLICK MAP TO PICK SUPPLIER COORDINATES
          </span>
        </div>
      ) : null}

      {state.events.length === 0 &&
      !state.running &&
      !state.floodActive &&
      !standbyDismissed ? (
        <div
          role="region"
          aria-label="Swarm standby overview"
          className="rg-hud-dock panel-highlight pointer-events-auto absolute top-1/2 left-1/2 z-[1000] w-[calc(100%-32px)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-md border border-[#1F242E] bg-[#090B0E]/90 p-5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--safe)]"
              />
              <span className="mono text-[10px] uppercase tracking-[0.08em] text-[var(--muted)]">
                HYDERABAD MESH · STANDBY
              </span>
            </div>
            <button
              type="button"
              aria-label="Dismiss standby notice"
              onClick={() => setStandbyDismissed(true)}
              className="rounded-md p-1 text-[var(--muted)] transition-colors hover:bg-white/[0.06] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <h2 className="mt-2.5 text-sm font-semibold text-[var(--text)]">
            Civic-to-Relief Swarm Ready
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
            {state.suppliers.length || 11} local pharmacies, water depots, and
            wholesalers are connected. Trigger a flash flood to watch the
            4-agent swarm mobilize.
          </p>

          <div className="mt-4">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => void runSwarm()}
            >
              <Waves className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Trigger Flash Flood</span>
            </Button>
          </div>
        </div>
      ) : null}

      <MapHudDock />
    </div>
  );
}
