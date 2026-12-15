import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f2f6fa" }}>
      <div className="card card-pad" style={{ maxWidth: 460, textAlign: "center" }}>
        <span className="chat-empty-icon" style={{ margin: "0 auto 16px" }}><FileQuestion size={25} /></span>
        <h1 style={{ margin: 0, letterSpacing: "-.04em" }}>Record not found</h1>
        <p style={{ color: "var(--muted)", margin: "9px 0 22px" }}>The page or supplier record you requested does not exist or is no longer available.</p>
        <Link href="/dashboard" className="btn btn-primary"><ArrowLeft size={16} /> Return to dashboard</Link>
      </div>
    </main>
  );
}
