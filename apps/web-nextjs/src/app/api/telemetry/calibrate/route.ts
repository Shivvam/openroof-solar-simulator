import { handlePostTelemetry } from "../../../../lib/handlers.js";
export async function POST(req: Request) { return handlePostTelemetry(req); }
