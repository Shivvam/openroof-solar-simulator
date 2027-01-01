import { CONSTANTS_V2 } from "@india-solar/engine";

export function buildOpenApiSpec(siteUrl: string) {
  const base = siteUrl.replace(/\/+$/, "");
  return {
    openapi: "3.1.0",
    info: {
      title: "OpenRoof — India Solar & BESS Simulation API",
      version: "2.0.0",
      description:
        "Free, open-source (Apache-2.0) API for Indian rooftop solar and LFP battery (BESS) simulation, pincode/DISCOM lookup, PM Surya Ghar subsidy math, GST breakdown, and dual-pack PDF proposal generation. No login required.",
      license: {
        name: "Apache-2.0",
        url: "https://www.apache.org/licenses/LICENSE-2.0",
      },
      "x-data-vintage": CONSTANTS_V2.vintage,
      "x-data-sources": `${base}/data-sources`,
      "x-llms-txt": `${base}/llms.txt`,
      "x-llms-full-txt": `${base}/llms-full.txt`,
    },
    servers: [{ url: base, description: "OpenRoof public instance" }],
    paths: {
      "/api/geo/pincode/{code}": {
        get: {
          operationId: "lookupPincode",
          summary: "Look up solar yield, climate, and DISCOM utility for a 6-digit Indian pincode",
          parameters: [
            {
              name: "code",
              in: "path",
              required: true,
              schema: { type: "string", pattern: "^[1-9]\\d{5}$" },
              example: "462016",
            },
          ],
          responses: {
            "200": { description: "Pincode record with city, state, coordinates, irradiance, and DISCOM IDs." },
            "400": { description: "Invalid 6-digit pincode format." },
            "404": { description: "Pincode not yet present in the offline dataset." },
          },
        },
      },
      "/api/simulate": {
        post: {
          operationId: "simulateSolarBess",
          summary: "Run a 35,040-step IST solar + battery simulation and return itemized INR pricing, subsidy, GST, and backup runtime",
          description: "Rate-limited (30 req/min per IP). Uses deterministic IST 15-minute physics. Returns 422 if a DISCOM tariff has blocked/null fields (zero-fabrication policy).",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SimulationInput" },
                example: {
                  asOf: "2027-01-15",
                  location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
                  consumption: { mode: "MONTHLY_KWH", monthlyKwh: 350, outage: { hoursPerDay: 2 } },
                  solar: { sizing: "FROM_BILL", panelW: 550, topology: "HYBRID", dcr: true },
                  battery: { sweep: true, chemistry: "LFP" },
                },
              },
            },
          },
          responses: {
            "200": { description: "Simulation output with sizing, generation, bill savings, battery sweep, GST, subsidy, and cashflow." },
            "400": { description: "Invalid JSON or schema validation error." },
            "404": { description: "Unknown pincode or DISCOM ID." },
            "422": { description: "DISCOM tariff incomplete or blocked (for example, missing PPAC)." },
            "429": { description: "Rate limit exceeded." },
          },
        },
      },
      "/api/proposal/generate": {
        post: {
          operationId: "generateProposalLinks",
          summary: "Generate short-lived signed URLs for the 3-page Sales Pack PDF and 3-page Engineer Pack PDF (BOM, SLD, layout)",
          description: "Rate-limited (5 req/min per IP). Smart-meter raw interval arrays are stripped from signed URLs for privacy. Links expire in 900 seconds.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SimulationInput" },
              },
            },
          },
          responses: {
            "200": { description: "Returns id, signedUrl (sales PDF), engineerSignedUrl, whatsappUrl, and expiresInSec." },
            "400": { description: "Invalid JSON or schema validation error." },
            "404": { description: "Unknown pincode or DISCOM ID." },
            "422": { description: "DISCOM tariff incomplete or blocked." },
            "429": { description: "Rate limit exceeded." },
          },
        },
      },
    },
    components: {
      schemas: {
        SimulationInput: {
          type: "object",
          required: ["location"],
          properties: {
            asOf: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", example: "2027-01-15" },
            location: {
              type: "object",
              required: ["pincode", "state", "city", "discomId"],
              properties: {
                pincode: { type: "string", pattern: "^[1-9]\\d{5}$" },
                state: { type: "string", pattern: "^[A-Z]{2}$" },
                city: { type: "string" },
                discomId: { type: "string" },
              },
            },
            consumption: {
              type: "object",
              properties: {
                mode: { type: "string", enum: ["BILL_BRACKET", "PRESET", "MONTHLY_KWH", "MONTHLY_INR", "KWH_12", "METER_FILE"] },
                monthlyKwh: { type: "number", minimum: 0 },
                monthlyInr: { type: "number", minimum: 0 },
                outage: {
                  type: "object",
                  properties: {
                    hoursPerDay: { type: "number", minimum: 0, maximum: 16 },
                  },
                },
              },
            },
            solar: {
              type: "object",
              properties: {
                sizing: { type: "string", enum: ["FROM_BILL", "KWP", "PANELS"] },
                kwp: { type: "number", minimum: 0, maximum: 500 },
                panelW: { type: "integer", enum: [400, 540, 550, 600, 610] },
                topology: { type: "string", enum: ["ON_GRID", "HYBRID", "OFF_GRID"] },
                dcr: { type: "boolean" },
              },
            },
            battery: {
              type: "object",
              properties: {
                sweep: { type: "boolean" },
                kwh: { type: "number", minimum: 0, maximum: 100 },
                chemistry: { type: "string", enum: ["LFP", "LEAD"] },
                strategy: { type: "string", enum: ["SELF", "TOD", "BACKUP", "PEAK"] },
              },
            },
          },
        },
      },
    },
  };
}
