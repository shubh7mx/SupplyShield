"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  Building2,
  CheckCircle2,
  CircleAlert,
  Database,
  FileSearch,
  Gauge,
  LoaderCircle,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/client";

interface TraceItem {
  name: string;
  arguments: Record<string, unknown>;
  ok: boolean;
  summary: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  trace?: TraceItem[];
  isError?: boolean;
}

const STARTER_PROMPTS = [
  "Give me the portfolio overview and tell me what needs attention.",
  "Which high-risk suppliers have missing mandatory certifications?",
  "Show me the open action queue sorted by risk.",
  "Summarize the risk breakdown for VoltCore Circuits.",
];

function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, lineIndex) => {
        const bullet = line.trimStart().startsWith("- ");
        const clean = bullet ? line.trimStart().slice(2) : line;
        const parts = clean.split(/(\*\*[^*]+\*\*)/g);
        const content = parts.map((part, index) => part.startsWith("**") && part.endsWith("**")
          ? <strong key={index}>{part.slice(2, -2)}</strong>
          : <span key={index}>{part}</span>);
        return bullet
          ? <div key={lineIndex} style={{ display: "flex", gap: 7 }}><span style={{ color: "#0b9c82" }}>•</span><span>{content}</span></div>
          : <div key={lineIndex} style={{ minHeight: line ? undefined : "0.7em" }}>{content}</div>;
      })}
    </>
  );
}

export function AssistantChat({ userName }: { userName: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState<"openrouter" | "local" | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const send = async (text = input) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: trimmed };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setSending(true);

    try {
      const history = nextMessages
        .filter((message) => !message.isError)
        .slice(-12)
        .map((message) => ({ role: message.role, content: message.content }));
      const response = await apiFetch("/api/ai/chat", { method: "POST", body: JSON.stringify({ messages: history }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessages((current) => [...current, {
          id: crypto.randomUUID(), role: "assistant", isError: true,
          content: data.error || "The copilot could not complete this request. Check the OpenRouter configuration and try again.",
        }]);
        return;
      }
      setMode(data.mode ?? null);
      setMessages((current) => [...current, {
        id: crypto.randomUUID(), role: "assistant", content: data.message || "No response text was returned.", trace: data.trace,
      }]);
    } catch {
      setMessages((current) => [...current, {
        id: crypto.randomUUID(), role: "assistant", isError: true,
        content: "The server could not be reached. Please try again.",
      }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="page-heading animate-in">
        <div>
          <div className="kicker">AI procurement analyst</div>
          <h1>Risk Copilot</h1>
          <p>Ask questions about live supplier data. The copilot calls authenticated tools for metrics, search, supplier evidence, risk policy, and registration.</p>
        </div>
        <div className="heading-actions">
          <span className="risk-badge risk-low"><Wrench size={13} /> {mode === "local" ? "Local tool mode" : "OpenRouter tool calling"}</span>
        </div>
      </div>

      <div className="assistant-layout">
        <section className="card chat-card animate-in" style={{ "--delay": "90ms" }}>
          <div className="chat-head">
            <span className="chat-avatar"><Bot size={20} /></span>
            <div><strong>SupplyShield Copilot</strong><span>Grounded in your live supplier portfolio and risk policy</span></div>
            <span className="chat-mode">{mode === "local" ? "DEMO TOOLS" : "TOOLS LIVE"}</span>
          </div>

          <div className="chat-body" ref={bodyRef}>
            {messages.length === 0 ? (
              <div className="chat-empty">
                <span className="chat-empty-icon"><Sparkles size={25} /></span>
                <h3>What should we investigate?</h3>
                <p>Ask for a portfolio summary, risky suppliers, a specific supplier’s breakdown, or use the copilot to register a supplier when you have all required details.</p>
              </div>
            ) : messages.map((message) => (
              <div key={message.id} className={`chat-message ${message.role}`}>
                <span className="message-avatar">{message.role === "assistant" ? <Bot size={15} /> : <UserRound size={15} />}</span>
                <div className="message-bubble" style={message.isError ? { background: "#fff1f2", borderColor: "#f3c3c8", color: "#922733" } : undefined}>
                  {message.isError && <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}><CircleAlert size={14} /><strong>Request could not run</strong></div>}
                  {message.trace && message.trace.length > 0 && (
                    <div className="tool-traces">
                      {message.trace.map((item, index) => (
                        <div className="tool-trace" key={`${item.name}-${index}`}>
                          {item.ok ? <CheckCircle2 size={13} /> : <CircleAlert size={13} />}
                          <span><strong>{item.name}</strong> · {item.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <RichText text={message.content} />
                </div>
              </div>
            ))}
            {sending && (
              <div className="chat-message assistant">
                <span className="message-avatar"><Bot size={15} /></span>
                <div className="message-bubble"><span className="typing-dots"><span /><span /><span /></span><span style={{ marginLeft: 8, color: "var(--muted)", fontSize: 12 }}>Calling supplier tools…</span></div>
              </div>
            )}
          </div>

          <div className="chat-composer">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              placeholder="Ask about suppliers, risk drivers, policy, or the review queue…"
              rows={1}
              maxLength={4000}
              disabled={sending}
              aria-label="Message the risk copilot"
            />
            <button className="send-button" onClick={() => void send()} disabled={sending || !input.trim()} aria-label="Send message">
              {sending ? <LoaderCircle size={18} className="sending-spinner" /> : <ArrowUp size={19} />}
            </button>
          </div>
        </section>

        <aside className="stack">
          <section className="card card-pad animate-in" style={{ "--delay": "160ms" }}>
            <div className="card-header"><div><h2>Try a prompt</h2><p>Each prompt triggers live data tools.</p></div></div>
            <div className="prompt-list">
              {STARTER_PROMPTS.map((prompt) => (
                <button key={prompt} className="prompt-button" onClick={() => void send(prompt)} disabled={sending}>{prompt}</button>
              ))}
            </div>
          </section>

          <section className="card card-pad animate-in" style={{ "--delay": "220ms" }}>
            <div className="card-header"><div><h2>Connected tools</h2><p>Role-checked server operations.</p></div></div>
            <div className="capability-list">
              <div className="capability"><span className="capability-icon"><Gauge size={14} /></span><div><strong>Portfolio summary</strong><span>Metrics, category exposure, attention queue</span></div></div>
              <div className="capability"><span className="capability-icon"><Search size={14} /></span><div><strong>Supplier search</strong><span>Query, category, risk, and status filters</span></div></div>
              <div className="capability"><span className="capability-icon"><FileSearch size={14} /></span><div><strong>Supplier evidence</strong><span>Documents, factors, gates, and timeline</span></div></div>
              <div className="capability"><span className="capability-icon"><Building2 size={14} /></span><div><strong>Register supplier</strong><span>Validated write operation with audit log</span></div></div>
              <div className="capability"><span className="capability-icon"><Database size={14} /></span><div><strong>Active risk policy</strong><span>Weights, thresholds, and certificate rules</span></div></div>
            </div>
          </section>

          <section className="copilot-cta animate-in" style={{ "--delay": "280ms" }}>
            <span className="copilot-cta-icon"><ShieldCheck size={19} /></span>
            <h2>Human decisions stay human</h2>
            <p>The copilot can inspect and register suppliers. Approval and rejection remain manager-only workflow actions with a documented audit trail.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
