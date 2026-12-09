export interface Coord {
  lat: number;
  lng: number;
}

export const HYDERABAD_CENTER: Coord = {
  lat: 17.385,
  lng: 78.4867,
};

export const HYDERABAD_BOUNDS = {
  minLat: 17.0,
  maxLat: 17.8,
  minLng: 78.1,
  maxLng: 78.9,
} as const;

/**
 * Illustrative 9-point irregular polygon along the Musi River corridor
 * from Nayapul/Chaderghat through Malakpet toward Amberpet.
 * Coordinates are approximate for hackathon demonstration.
 */
export const HYDERABAD_FLASH_FLOOD_POLYGON: { ring: Coord[] } = {
  ring: [
    { lat: 17.372, lng: 78.472 },
    { lat: 17.386, lng: 78.475 },
    { lat: 17.3895, lng: 78.4865 },
    { lat: 17.392, lng: 78.498 },
    { lat: 17.3965, lng: 78.516 },
    { lat: 17.384, lng: 78.521 },
    { lat: 17.371, lng: 78.512 },
    { lat: 17.367, lng: 78.496 },
    { lat: 17.365, lng: 78.479 },
  ],
};

/**
 * Smaller Musi corridor buffer used when moderate live rainfall is detected
 * without an explicit flash-flood simulation.
 */
export const HYDERABAD_MODERATE_FLOOD_POLYGON: { ring: Coord[] } = {
  ring: [
    { lat: 17.376, lng: 78.484 },
    { lat: 17.382, lng: 78.486 },
    { lat: 17.384, lng: 78.501 },
    { lat: 17.376, lng: 78.503 },
  ],
};

/**
 * Minimal empty-risk reference polygon used when rainfall is LOW.
 */
export const HYDERABAD_LOW_RISK_POLYGON: { ring: Coord[] } = {
  ring: [
    { lat: 17.379, lng: 78.489 },
    { lat: 17.3795, lng: 78.4895 },
    { lat: 17.379, lng: 78.49 },
    { lat: 17.3785, lng: 78.4895 },
  ],
};

export const CENTRAL_WAREHOUSE = {
  id: "warehouse-medchal-central",
  name: "Central Warehouse (Medchal)",
  location: { lat: 17.5, lng: 78.54 },
} as const;

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
export const DEFAULT_GEMINI_FAST_MODEL = "gemini-3.5-flash-lite";
