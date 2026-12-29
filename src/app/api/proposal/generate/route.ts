import { handlePostProposalGenerate } from "../../../../lib/handlers.js";
export async function POST(req: Request) { return handlePostProposalGenerate(req); }
