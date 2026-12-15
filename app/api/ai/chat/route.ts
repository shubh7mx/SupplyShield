import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeApi, parseBody } from "@/lib/api-helpers";
import { runAssistant } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

const chatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(4000),
  })).min(1).max(12),
});

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, { csrf: true });
  if ("error" in auth) return auth.error;
  const parsed = await parseBody(request, chatSchema);
  if ("error" in parsed) return parsed.error;
  try {
    const result = await runAssistant(parsed.data.messages, auth.user, request);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Assistant request failed.";
    const status = /OpenRouter|fetch|timeout/i.test(message) ? 502 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
