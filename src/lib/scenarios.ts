import type { Stock } from "@/schemas";

export interface ScenarioPreset {
  id: string;
  label: string;
  shortLabel: string;
  shelterId: string;
  needs: Partial<Stock>;
}

export const SCENARIO_PRESETS: readonly ScenarioPreset[] = [
  {
    id: "chaderghat-flash-flood",
    label: "Chaderghat Flood",
    shortLabel: "Chaderghat Flood",
    shelterId: "shelter-chaderghat",
    needs: {},
  },
  {
    id: "amberpet-waterlogging",
    label: "Amberpet Surge",
    shortLabel: "Amberpet Surge",
    shelterId: "shelter-amberpet",
    needs: {
      water_litres: 700,
      dry_ration_packs: 180,
    },
  },
  {
    id: "malakpet-medical-surge",
    label: "Malakpet Medical",
    shortLabel: "Malakpet Medical",
    shelterId: "shelter-malakpet",
    needs: {
      medicine_kits: 80,
      water_litres: 400,
    },
  },
];

function extractQuantity(text: string, patterns: readonly RegExp[]): number | undefined {
  for (const re of patterns) {
    const match = re.exec(text);
    const numStr = match?.[1];
    if (numStr) {
      const parsed = Number.parseInt(numStr, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.min(100000, parsed);
      }
    }
  }
  return undefined;
}

export function parseCommanderPrompt(
  prompt: string,
  fallbackShelterId: string
): { shelterId: string; needs: Partial<Stock> } {
  const lower = prompt.toLowerCase();

  let shelterId = fallbackShelterId;
  if (lower.includes("amberpet")) {
    shelterId = "shelter-amberpet";
  } else if (lower.includes("malakpet")) {
    shelterId = "shelter-malakpet";
  } else if (lower.includes("chaderghat")) {
    shelterId = "shelter-chaderghat";
  }

  const water = extractQuantity(lower, [
    /(\d+)\s*(?:l|litres?|liters?)\s*(?:of\s*)?(?:water)?/i,
    /(\d+)\s+water/i,
    /water\s*(?::|=|of)?\s*(\d+)/i,
  ]);

  const medicine = extractQuantity(lower, [
    /(\d+)\s*(?:med(?:icine)?\s*(?:kits?)?|kits?)/i,
    /med(?:icine)?\s*(?:kits?)?\s*(?::|=|of)?\s*(\d+)/i,
  ]);

  const rations = extractQuantity(lower, [
    /(\d+)\s*(?:dry\s*)?(?:ration\s*(?:packs?)?|packs?|food)/i,
    /rations?\s*(?:packs?)?\s*(?::|=|of)?\s*(\d+)/i,
  ]);

  const needs: Partial<Stock> = {};
  if (water !== undefined) needs.water_litres = water;
  if (medicine !== undefined) needs.medicine_kits = medicine;
  if (rations !== undefined) needs.dry_ration_packs = rations;

  return { shelterId, needs };
}
