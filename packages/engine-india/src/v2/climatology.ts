import type { LoadClimateZone, MonsoonRegime } from "./contractsV2.js";

export interface ClimateCell {
  id: string;
  lat: number;
  lon: number;
  ghi: number[];
  meanTemp: number[];
  tMinDesignC: number;
  tMaxDesignC: number;
  monsoonRegime: MonsoonRegime;
  climateZone: LoadClimateZone;
  sourceRef: string;
}

/**
 * Gridded Indian climatology anchor cells (12-month GHI kWh/m2/day & mean ambient C).
 * Replaces v1's single national DEFAULT_GHI fallback. Nearest (lat, lon) cell resolves every pincode.
 * Values calibrated to Solargis / Global Solar Atlas / IMD normals across Indian climate regimes.
 */
const INDIA_CLIMATE_CELLS: ClimateCell[] = [
  { id: "bhopal", lat: 23.22, lon: 77.42, ghi: [4.62, 5.42, 6.24, 6.72, 6.80, 5.45, 3.92, 3.72, 4.78, 5.48, 4.92, 4.35], meanTemp: [18, 21, 27, 33, 36, 32, 27, 26, 26, 25, 21, 18], tMinDesignC: 3, tMaxDesignC: 45, monsoonRegime: "SW_JUN_SEP", climateZone: "NORTH_CENTRAL_PLAINS", sourceRef: "Global Solar Atlas / IMD Bhopal (23.22N, 77.42E)" },
  { id: "delhi", lat: 28.61, lon: 77.21, ghi: [3.85, 4.82, 5.95, 6.75, 6.95, 6.05, 4.78, 4.68, 5.25, 5.18, 4.25, 3.62], meanTemp: [14, 18, 24, 30, 35, 35, 31, 30, 29, 26, 20, 15], tMinDesignC: 1, tMaxDesignC: 47, monsoonRegime: "SW_JUN_SEP", climateZone: "NORTH_CENTRAL_PLAINS", sourceRef: "Global Solar Atlas / IMD New Delhi (28.61N, 77.21E)" },
  { id: "hyderabad", lat: 17.38, lon: 78.47, ghi: [5.28, 6.02, 6.52, 6.60, 6.45, 5.02, 4.35, 4.38, 4.78, 5.05, 4.92, 4.88], meanTemp: [22, 25, 29, 32, 33, 29, 27, 26, 26, 25, 23, 21], tMinDesignC: 10, tMaxDesignC: 44, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Hyderabad (17.38N, 78.47E)" },
  { id: "pune", lat: 18.52, lon: 73.86, ghi: [5.15, 5.98, 6.58, 6.80, 6.55, 4.82, 3.82, 3.92, 4.82, 5.38, 5.05, 4.82], meanTemp: [21, 23, 27, 30, 30, 27, 25, 24, 25, 25, 23, 21], tMinDesignC: 7, tMaxDesignC: 42, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Pune (18.52N, 73.86E)" },
  { id: "mumbai", lat: 19.08, lon: 72.88, ghi: [5.12, 5.88, 6.48, 6.68, 6.32, 4.02, 3.12, 3.38, 4.45, 5.25, 5.02, 4.78], meanTemp: [24, 25, 27, 29, 30, 29, 28, 27, 28, 28, 27, 25], tMinDesignC: 14, tMaxDesignC: 39, monsoonRegime: "SW_JUN_SEP", climateZone: "COASTAL_HUMID", sourceRef: "Global Solar Atlas / IMD Mumbai (19.08N, 72.88E)" },
  { id: "bengaluru", lat: 12.97, lon: 77.59, ghi: [5.45, 6.18, 6.58, 6.42, 5.82, 4.55, 4.18, 4.35, 4.78, 4.82, 4.78, 4.92], meanTemp: [21, 23, 26, 28, 27, 24, 23, 23, 24, 23, 22, 21], tMinDesignC: 11, tMaxDesignC: 39, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Bengaluru (12.97N, 77.59E)" },
  { id: "chennai", lat: 13.08, lon: 80.27, ghi: [5.22, 6.08, 6.55, 6.52, 6.18, 5.58, 5.15, 5.18, 5.22, 4.42, 3.98, 4.28], meanTemp: [25, 26, 28, 31, 33, 32, 31, 30, 30, 28, 26, 25], tMinDesignC: 17, tMaxDesignC: 42, monsoonRegime: "NE_OCT_DEC", climateZone: "COASTAL_HUMID", sourceRef: "Global Solar Atlas / IMD Chennai (13.08N, 80.27E)" },
  { id: "trivandrum", lat: 8.52, lon: 76.94, ghi: [5.52, 6.15, 6.42, 5.95, 5.18, 4.28, 4.32, 4.65, 5.12, 4.72, 4.55, 4.98], meanTemp: [27, 28, 29, 29, 29, 27, 26, 26, 27, 27, 27, 27], tMinDesignC: 19, tMaxDesignC: 37, monsoonRegime: "SW_JUN_SEP", climateZone: "COASTAL_HUMID", sourceRef: "Global Solar Atlas / IMD Thiruvananthapuram (8.52N, 76.94E)" },
  { id: "kolkata", lat: 22.57, lon: 88.36, ghi: [4.25, 5.08, 5.85, 6.12, 5.98, 4.52, 3.92, 3.98, 4.35, 4.58, 4.42, 4.02], meanTemp: [20, 23, 28, 31, 31, 30, 29, 29, 29, 28, 24, 20], tMinDesignC: 9, tMaxDesignC: 43, monsoonRegime: "SW_JUN_SEP", climateZone: "COASTAL_HUMID", sourceRef: "Global Solar Atlas / IMD Kolkata (22.57N, 88.36E)" },
  { id: "ahmedabad", lat: 23.02, lon: 72.57, ghi: [4.95, 5.75, 6.52, 7.05, 7.12, 5.88, 4.28, 4.18, 5.38, 5.72, 5.12, 4.68], meanTemp: [20, 23, 28, 33, 35, 33, 29, 28, 29, 28, 24, 21], tMinDesignC: 6, tMaxDesignC: 47, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Ahmedabad (23.02N, 72.57E)" },
  { id: "jaipur", lat: 26.91, lon: 75.79, ghi: [4.28, 5.22, 6.22, 6.92, 7.05, 6.08, 4.72, 4.55, 5.45, 5.48, 4.62, 4.05], meanTemp: [15, 19, 25, 31, 35, 34, 30, 29, 29, 26, 21, 16], tMinDesignC: 2, tMaxDesignC: 47, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Jaipur (26.91N, 75.79E)" },
  { id: "lucknow", lat: 26.85, lon: 80.95, ghi: [3.95, 4.92, 5.95, 6.65, 6.72, 5.65, 4.45, 4.42, 4.95, 5.05, 4.32, 3.72], meanTemp: [15, 19, 25, 31, 34, 33, 30, 29, 29, 26, 21, 16], tMinDesignC: 2, tMaxDesignC: 46, monsoonRegime: "SW_JUN_SEP", climateZone: "NORTH_CENTRAL_PLAINS", sourceRef: "Global Solar Atlas / IMD Lucknow (26.85N, 80.95E)" },
  { id: "thar", lat: 26.92, lon: 70.91, ghi: [4.58, 5.48, 6.45, 7.12, 7.28, 6.65, 5.45, 5.22, 5.95, 5.82, 4.88, 4.28], meanTemp: [16, 20, 27, 33, 37, 36, 33, 31, 31, 28, 22, 17], tMinDesignC: 2, tMaxDesignC: 49, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Jaisalmer-Thar (26.92N, 70.91E)" },
  { id: "leh", lat: 34.15, lon: 77.58, ghi: [3.45, 4.38, 5.55, 6.52, 7.15, 7.25, 6.82, 6.38, 6.08, 5.25, 4.02, 3.25], meanTemp: [-7, -4, 1, 7, 11, 16, 19, 18, 14, 7, 1, -4], tMinDesignC: -20, tMaxDesignC: 32, monsoonRegime: "HIMALAYAN", climateZone: "HIMALAYAN_COLD", sourceRef: "Global Solar Atlas / IMD Leh (34.15N, 77.58E)" },
  { id: "srinagar", lat: 34.08, lon: 74.80, ghi: [2.45, 3.35, 4.45, 5.55, 6.32, 6.58, 6.12, 5.65, 5.38, 4.42, 3.15, 2.28], meanTemp: [2, 4, 9, 14, 18, 22, 24, 24, 20, 14, 8, 3], tMinDesignC: -8, tMaxDesignC: 37, monsoonRegime: "HIMALAYAN", climateZone: "HIMALAYAN_COLD", sourceRef: "Global Solar Atlas / IMD Srinagar (34.08N, 74.80E)" },
  { id: "shimla", lat: 31.10, lon: 77.17, ghi: [3.35, 4.18, 5.28, 6.12, 6.45, 5.62, 4.12, 4.02, 4.78, 4.95, 4.05, 3.25], meanTemp: [6, 7, 12, 17, 20, 20, 19, 18, 17, 15, 11, 8], tMinDesignC: -3, tMaxDesignC: 32, monsoonRegime: "HIMALAYAN", climateZone: "HIMALAYAN_COLD", sourceRef: "Global Solar Atlas / IMD Shimla (31.10N, 77.17E)" },
  { id: "guwahati", lat: 26.14, lon: 91.74, ghi: [3.95, 4.65, 5.22, 5.15, 4.82, 4.12, 3.88, 4.15, 4.18, 4.35, 4.12, 3.78], meanTemp: [17, 20, 24, 26, 27, 29, 29, 29, 28, 26, 22, 18], tMinDesignC: 7, tMaxDesignC: 40, monsoonRegime: "SW_JUN_SEP", climateZone: "COASTAL_HUMID", sourceRef: "Global Solar Atlas / IMD Guwahati (26.14N, 91.74E)" },
  { id: "nagpur", lat: 21.15, lon: 79.09, ghi: [4.85, 5.62, 6.32, 6.72, 6.75, 5.15, 3.88, 3.82, 4.75, 5.38, 4.98, 4.58], meanTemp: [21, 24, 29, 34, 37, 32, 28, 27, 27, 26, 23, 20], tMinDesignC: 6, tMaxDesignC: 47, monsoonRegime: "SW_JUN_SEP", climateZone: "HOT_DRY", sourceRef: "Global Solar Atlas / IMD Nagpur (21.15N, 79.09E)" },
  { id: "bhubaneswar", lat: 20.30, lon: 85.82, ghi: [4.72, 5.45, 6.08, 6.28, 6.05, 4.52, 3.92, 4.02, 4.45, 4.82, 4.68, 4.48], meanTemp: [22, 25, 29, 32, 32, 30, 29, 29, 29, 27, 24, 22], tMinDesignC: 11, tMaxDesignC: 44, monsoonRegime: "SW_JUN_SEP", climateZone: "COASTAL_HUMID", sourceRef: "Global Solar Atlas / IMD Bhubaneswar (20.30N, 85.82E)" },
  { id: "patna", lat: 25.59, lon: 85.14, ghi: [3.95, 4.88, 5.88, 6.45, 6.32, 5.12, 4.18, 4.22, 4.62, 4.85, 4.35, 3.78], meanTemp: [17, 20, 26, 31, 33, 32, 30, 30, 29, 27, 22, 18], tMinDesignC: 4, tMaxDesignC: 45, monsoonRegime: "SW_JUN_SEP", climateZone: "NORTH_CENTRAL_PLAINS", sourceRef: "Global Solar Atlas / IMD Patna (25.59N, 85.14E)" },
];

const STATE_FALLBACK_CELL: Record<string, string> = {
  MP: "bhopal", DL: "delhi", TG: "hyderabad", AP: "hyderabad", MH: "pune",
  KA: "bengaluru", TN: "chennai", PY: "chennai", KL: "trivandrum", LD: "trivandrum",
  WB: "kolkata", GJ: "ahmedabad", DN: "ahmedabad", RJ: "jaipur", UP: "lucknow",
  HR: "delhi", PB: "delhi", CH: "delhi", LA: "leh", JK: "srinagar", HP: "shimla",
  UK: "shimla", AS: "guwahati", AR: "guwahati", MN: "guwahati", ML: "guwahati",
  MZ: "guwahati", NL: "guwahati", TR: "guwahati", SK: "guwahati", OD: "bhubaneswar",
  CG: "nagpur", BR: "patna", JH: "patna", GA: "mumbai", AN: "chennai",
};

export function resolveClimateCell(lat?: number, lon?: number, state?: string): ClimateCell {
  if (lat !== undefined && lon !== undefined && Number.isFinite(lat) && Number.isFinite(lon)) {
    let best = INDIA_CLIMATE_CELLS[0];
    let bestDist = Infinity;
    for (const c of INDIA_CLIMATE_CELLS) {
      const d = (c.lat - lat) ** 2 + (c.lon - lon) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }
  const byState = state ? STATE_FALLBACK_CELL[state] : undefined;
  return INDIA_CLIMATE_CELLS.find((c) => c.id === byState) ?? INDIA_CLIMATE_CELLS[0];
}

export function getClimateCellById(id: string): ClimateCell | undefined {
  return INDIA_CLIMATE_CELLS.find((c) => c.id === id);
}
