"use client";

import { useEffect } from "react";
import { CircleAlert, RotateCcw } from "lucide-react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f2f6fa" }}>
      <div className="card card-pad" style={{ maxWidth: 480, textAlign: "center" }}>
        <span className="chat-empty-icon" style={{ margin: "0 auto 16px", background: "#feecef", color: "#b42e3b" }}><CircleAlert size={25} /></span>
        <h1 style={{ margin: 0, letterSpacing: "-.04em" }}>Something went wrong</h1>
        <p style={{ color: "var(--muted)", margin: "9px 0 22px" }}>The workspace could not complete this request. Retry the action, or check the server log if the issue continues.</p>
        <button className="btn btn-primary" onClick={reset}><RotateCcw size={16} /> Try again</button>
      </div>
    </main>
  );
}
