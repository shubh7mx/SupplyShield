import type { NextRequest } from "next/server";
import { AI_TOOLS, executeAiTool } from "./ai-tools";
import type { SessionUser } from "./types";

export interface ChatInputMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ToolTrace {
  name: string;
  arguments: Record<string, unknown>;
  ok: boolean;
  summary: string;
}

interface OpenRouterToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

interface OpenRouterMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: OpenRouterToolCall[];
  tool_call_id?: string;
  name?: string;
}

const SYSTEM_PROMPT = `You are SupplyShield Copilot, a procurement due-diligence analyst.
Always use the provided tools to inspect live supplier data before answering questions about suppliers, risk, approvals, or portfolio metrics.
Ground every number and claim in tool results. Explain risk using the policy's factors, hard gates, and evidence confidence. Missing evidence is a risk, not proof of poor performance. Never invent documents, metrics, or decisions.
You can register a supplier only when the user provides every required field. You cannot approve or reject suppliers; direct approval decisions to the procurement manager workflow. Keep answers practical and concise, using bullets when comparing suppliers.`;

function formatLocalFallback(trace: ToolTrace[], userMessage: string): string {
  const successful = trace.filter((item) => item.ok);
  if (!successful.length) {
    return "I’m running in local demo mode because OPENROUTER_API_KEY is not configured. You can still ask for the dashboard summary, high-risk suppliers, the action queue, or a specific supplier’s risk breakdown.";
  }
  const lines = successful.map((item) => `- **${item.name}**: ${item.summary}`);
  return `OpenRouter is not configured, so I used local tool calling for “${userMessage.slice(0, 80)}”.\n\n${lines.join("\n")}\n\nAdd an OpenRouter API key to enable full conversational analysis.`;
}

async function runLocalFallback(
  userMessage: string,
  user: SessionUser,
  request: NextRequest,
): Promise<{ message: string; trace: ToolTrace[]; mode: "local" }> {
  const lower = userMessage.toLowerCase();
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  if (/dashboard|overview|portfolio|summar/.test(lower)) calls.push({ name: "get_dashboard_summary", args: {} });
  if (/action|queue|pending|waiting/.test(lower)) calls.push({ name: "list_action_queue", args: {} });
  if (/high.?risk|highest.?risk/.test(lower)) calls.push({ name: "search_suppliers", args: { riskLevel: "high" } });
  if (/policy|weights|threshold/.test(lower)) calls.push({ name: "get_risk_policy", args: {} });
  const supplierMatch = userMessage.match(/(?:for|about|supplier)\s+([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,4})/);
  if (supplierMatch?.[1] && !/dashboard|action queue|high risk|policy/i.test(supplierMatch[1])) {
    calls.push({ name: "get_supplier_details", args: { supplierName: supplierMatch[1] } });
  }
  if (!calls.length) {
    calls.push({ name: "get_dashboard_summary", args: {} });
  }
  const trace: ToolTrace[] = [];
  let context = "";
  for (const call of calls.slice(0, 3)) {
    const result = await executeAiTool(call.name, JSON.stringify(call.args), user, request);
    trace.push({ name: call.name, arguments: call.args, ok: result.ok, summary: result.summary });
    context += `\n${call.name}: ${JSON.stringify(result.data ?? { error: result.error })}\n`;
  }
  const descriptive = `${formatLocalFallback(trace, userMessage)}\n\nLive tool snapshot:${context.slice(0, 1800)}`;
  return { message: descriptive, trace, mode: "local" };
}

export async function runAssistant(
  messages: ChatInputMessage[],
  user: SessionUser,
  request: NextRequest,
): Promise<{ message: string; trace: ToolTrace[]; mode: "openrouter" | "local" }> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  const lastUser = [...messages].reverse().find((message) => message.role === "user")?.content ?? "";
  if (!apiKey) return runLocalFallback(lastUser, user, request);

  const configuredModel = process.env.OPENROUTER_MODEL?.trim() || "openrouter/free";
  const modelCandidates = [...new Set([
    configuredModel,
    "openrouter/free",
    "meta/muse-ember-1.1:free",
  ])];
  let activeModel: string | null = null;
  const conversation: OpenRouterMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages.slice(-12).map((message) => ({ role: message.role, content: message.content })),
  ];
  const trace: ToolTrace[] = [];

  for (let iteration = 0; iteration < 5; iteration += 1) {
    let response: Response | null = null;
    let lastError = "";
    const candidates: string[] = activeModel
      ? [activeModel, ...modelCandidates.filter((model) => model !== activeModel)]
      : modelCandidates;

    for (const candidate of candidates) {
      const attempt = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
          "X-Title": "SupplyShield Due Diligence",
        },
        body: JSON.stringify({
          model: candidate,
          messages: conversation,
          tools: AI_TOOLS,
          tool_choice: "auto",
          temperature: 0.2,
          max_tokens: 900,
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (attempt.ok) {
        response = attempt;
        activeModel = candidate;
        break;
      }
      const payload = await attempt.text().catch(() => "");
      lastError = `OpenRouter request failed (${attempt.status}). ${payload.slice(0, 280)}`;
      if (![404, 429, 502, 503].includes(attempt.status)) break;
      activeModel = null;
    }

    if (!response) {
      throw new Error(lastError || "OpenRouter request failed.");
    }
    const data = await response.json() as {
      choices?: Array<{ message?: { role: "assistant"; content: string | null; tool_calls?: OpenRouterToolCall[] } }>;
    };
    const assistant = data.choices?.[0]?.message;
    if (!assistant) throw new Error("OpenRouter returned an empty response.");

    if (!assistant.tool_calls?.length) {
      return { message: assistant.content || "I could not produce a response from the available data.", trace, mode: "openrouter" };
    }

    conversation.push({ role: "assistant", content: assistant.content, tool_calls: assistant.tool_calls });
    for (const toolCall of assistant.tool_calls) {
      const execution = await executeAiTool(toolCall.function.name, toolCall.function.arguments, user, request);
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(toolCall.function.arguments || "{}") as Record<string, unknown>;
      } catch {
        args = {};
      }
      trace.push({ name: toolCall.function.name, arguments: args, ok: execution.ok, summary: execution.summary });
      conversation.push({
        role: "tool",
        tool_call_id: toolCall.id,
        name: toolCall.function.name,
        content: JSON.stringify(execution.ok ? execution.data : { error: execution.error }),
      });
    }
  }

  return {
    message: "I completed the available tool checks but need a simpler question to finish the analysis.",
    trace,
    mode: "openrouter",
  };
}
