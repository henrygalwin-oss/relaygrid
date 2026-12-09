import L from "leaflet";
import type { SupplierType } from "@/schemas";

export function createShelterIcon(): L.DivIcon {
  const html = `
    <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
      <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true">
        <circle cx="15" cy="15" r="11" stroke="#F3F5F8" stroke-opacity="0.35" stroke-width="1" class="rg-radar-ring" />
        <circle cx="15" cy="15" r="7.5" stroke="#F3F5F8" stroke-opacity="0.85" stroke-width="1.25" fill="rgba(9,11,14,0.75)" />
        <circle cx="15" cy="15" r="3.5" fill="#30A46C" />
      </svg>
    </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

export function createSupplierIcon(
  type: SupplierType,
  isLocked: boolean,
  isNewBurst: boolean
): L.DivIcon {
  const accent =
    type === "PHARMACY"
      ? "#F3F5F8"
      : type === "WATER_DEPOT"
        ? "#30A46C"
        : "#E5A93C";

  const glyph =
    type === "PHARMACY"
      ? `<path d="M13 9V17M9 13H17" stroke="${accent}" stroke-width="1.6" stroke-linecap="square"/>`
      : type === "WATER_DEPOT"
        ? `<path d="M13 8.5C13 8.5 9.8 12.1 9.8 14.3C9.8 16.1 11.2 17.5 13 17.5C14.8 17.5 16.2 16.1 16.2 14.3C16.2 12.1 13 8.5 13 8.5Z" stroke="${accent}" stroke-width="1.4" fill="rgba(48,164,108,0.2)"/>`
        : `<rect x="9.5" y="9.5" width="7" height="7" stroke="${accent}" stroke-width="1.4" fill="rgba(229,169,60,0.16)"/>`;

  const lockedRing = isLocked
    ? `<circle cx="13" cy="13" r="11.5" stroke="#30A46C" stroke-width="1.5" stroke-dasharray="3 2" />`
    : `<circle cx="13" cy="13" r="10.5" stroke="${accent}" stroke-opacity="0.22" stroke-width="1" class="rg-supplier-pulse" />`;

  const burstRing = isNewBurst
    ? `<circle cx="13" cy="13" r="12" stroke="#30A46C" stroke-width="2" class="rg-onboard-burst" />`
    : "";

  const html = `
    <div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
        ${burstRing}
        ${lockedRing}
        <rect x="4.5" y="4.5" width="17" height="17" rx="3" transform="rotate(45 13 13)" fill="#11141A" stroke="${isLocked ? "#30A46C" : "#2E3646"}" stroke-width="1.2"/>
        ${glyph}
      </svg>
    </div>`;

  return L.divIcon({
    className: "",
    html,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export function createHandoffIcon(): L.DivIcon {
  const html = `
    <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" style="filter:drop-shadow(0 0 8px rgba(229,169,60,0.75));">
        <circle cx="14" cy="14" r="10" stroke="#E5A93C" stroke-opacity="0.45" stroke-width="1.5" class="rg-radar-ring" />
        <circle cx="14" cy="14" r="6" fill="#090B0E" stroke="#E5A93C" stroke-width="2" />
        <circle cx="14" cy="14" r="2.5" fill="#E5A93C" />
      </svg>
    </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function createVehicleIcon(bearingDeg: number, color: string): L.DivIcon {
  const html = `
    <div style="width:20px;height:20px;display:flex;align-items:center;justify-content:center;transform:rotate(${bearingDeg}deg);">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" style="filter:drop-shadow(0 0 4px rgba(0,0,0,0.9));">
        <path d="M8 1.5L13.5 13.5L8 10.8L2.5 13.5L8 1.5Z" fill="${color}" stroke="#090B0E" stroke-width="1.2"/>
      </svg>
    </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export function createCentroidLabelIcon(label: string): L.DivIcon {
  const html = `
    <div class="mono" style="white-space:nowrap;background:rgba(17,20,26,0.88);border:1px solid rgba(229,72,77,0.55);color:#F3F5F8;font-size:10px;padding:3px 7px;border-radius:6px;letter-spacing:0.06em;transform:translate(-50%,-50%);box-shadow:inset 0 1px 0 0 rgba(255,255,255,0.06);">
      ${label}
    </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}
