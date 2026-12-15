"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Procurement manager", email: "manager@supplyshield.demo", password: "Manager123!", note: "Review & approve" },
  { label: "Administrator", email: "admin@supplyshield.demo", password: "Admin123!", note: "Policy & users" },
];

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("manager@supplyshield.demo");
  const [password, setPassword] = useState("Manager123!");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Unable to sign in. Please try again.");
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("The server could not be reached. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={submit}>
        {error && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{error}</span></div>}
        <div className="field">
          <label htmlFor="email">Work email</label>
          <div className="password-wrap">
            <span className="input-icon"><Mail size={17} /></span>
            <input id="email" className="input" style={{ paddingLeft: 38 }} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="password-wrap">
            <span className="input-icon"><LockKeyhole size={17} /></span>
            <input id="password" className="input" style={{ paddingLeft: 38 }} type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
        <button className="btn btn-primary btn-lg btn-full" type="submit" disabled={loading}>
          {loading ? <LoaderCircle size={18} className="sending-spinner" /> : <LockKeyhole size={17} />}
          {loading ? "Verifying access…" : "Enter workspace"}
          {!loading && <ArrowRight size={17} />}
        </button>
      </form>

      <div className="demo-box">
        <div className="demo-box-title">Demo access — choose a role</div>
        <div className="demo-buttons">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              className="demo-credential"
              onClick={() => { setEmail(account.email); setPassword(account.password); setError(""); }}
            >
              <strong>{account.label}</strong>
              <span>{account.note} · click to fill</span>
            </button>
          ))}
        </div>
        <p className="field-hint" style={{ margin: "10px 2px 0" }}>Demo passwords are shown here for local evaluation. Replace seeded accounts before production use.</p>
      </div>
    </>
  );
}
