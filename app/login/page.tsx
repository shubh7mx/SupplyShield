import { redirect } from "next/navigation";
import { ShieldCheck, Sparkles, CheckCircle2 } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await getSession();
  if (session) redirect("/dashboard");
  const params = await searchParams;
  const nextPath = params.next?.startsWith("/") && !params.next.startsWith("//") ? params.next : "/dashboard";

  return (
    <main className="login-page">
      <section className="login-hero">
        <div className="hero-blob one" />
        <div className="hero-blob two" />
        <div className="brand-large">
          <span className="brand-mark"><ShieldCheck size={24} strokeWidth={2.3} /></span>
          SupplyShield
        </div>

        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={13} /> Intelligent supplier due diligence</div>
          <h1>Know your supplier <span>before you commit.</span></h1>
          <p>One evidence-backed workspace for supplier verification, explainable risk scoring, and procurement decisions your team can audit with confidence.</p>
          <div className="hero-proof">
            <div className="hero-proof-item"><strong>4 pillars</strong><span>Compliance, quality, delivery & finance</span></div>
            <div className="hero-proof-item"><strong>0 guesswork</strong><span>Every risk score explains itself</span></div>
            <div className="hero-proof-item"><strong>1 trail</strong><span>Documents, rules and decisions linked</span></div>
          </div>
        </div>

        <div className="hero-footnote">
          <CheckCircle2 size={14} /> Built for 200+ supplier automotive procurement networks
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="eyebrow">Secure procurement workspace</div>
          <h2 style={{ marginTop: 16 }}>Welcome back</h2>
          <p>Sign in with your procurement manager or administrator account.</p>
          <LoginForm nextPath={nextPath} />
        </div>
      </section>
    </main>
  );
}
