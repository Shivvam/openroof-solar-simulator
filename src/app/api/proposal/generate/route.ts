import { handlePostProposalGenerate } from "../../../../lib/handlers.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) { return handlePostProposalGenerate(req); }
