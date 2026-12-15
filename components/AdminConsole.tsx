"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  CircleAlert,
  Gauge,
  History,
  LoaderCircle,
  LockKeyhole,
  Save,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  UsersRound,
} from "lucide-react";
import { apiFetch } from "@/lib/client";
import { formatDate, humanizeAction, timeAgo } from "@/lib/format";
import { BUSINESS_CATEGORIES, type RiskPolicy, type UserRole } from "@/lib/types";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string;
  actorName: string | null;
  createdAt: string;
}

export function AdminConsole({
  currentUserId,
  policy: initialPolicy,
  users,
  audits,
  supplierCount,
}: {
  currentUserId: string;
  policy: RiskPolicy;
  users: AdminUser[];
  audits: AuditItem[];
  supplierCount: number;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"policy" | "users" | "audit">("policy");
  const [weights, setWeights] = useState(initialPolicy.weights);
  const [thresholds, setThresholds] = useState(initialPolicy.thresholds);
  const [certText, setCertText] = useState<Record<string, string>>(() => Object.fromEntries(
    BUSINESS_CATEGORIES.map((category) => [category, (initialPolicy.requiredCertifications[category] ?? []).join(", ")]),
  ));
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyError, setPolicyError] = useState("");
  const [policyNotice, setPolicyNotice] = useState("");
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>(() => Object.fromEntries(users.map((user) => [user.id, user.role])));
  const [userBusy, setUserBusy] = useState<string | null>(null);
  const [userError, setUserError] = useState("");
  const [userNotice, setUserNotice] = useState("");

  useEffect(() => {
    setRoleDrafts(Object.fromEntries(users.map((user) => [user.id, user.role])));
  }, [users]);

  const weightSum = Object.values(weights).reduce((sum, value) => sum + value, 0);
  const updateWeight = (key: keyof typeof weights, value: number) => setWeights((current) => ({ ...current, [key]: value }));

  const savePolicy = async (event: React.FormEvent) => {
    event.preventDefault();
    if (weightSum !== 100) {
      setPolicyError(`Weights currently add up to ${weightSum}%. They must total exactly 100%.`);
      return;
    }
    setSavingPolicy(true);
    setPolicyError("");
    setPolicyNotice("");
    try {
      const response = await apiFetch("/api/admin/policy", {
        method: "PUT",
        body: JSON.stringify({
          weights,
          thresholds,
          requiredCertifications: Object.fromEntries(BUSINESS_CATEGORIES.map((category) => [
            category,
            (certText[category] ?? "").split(",").map((item) => item.trim()).filter(Boolean),
          ])),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPolicyError(data.error || "Unable to publish the risk policy.");
        return;
      }
      setPolicyNotice(`Policy v${data.policy.version} published. ${data.reevaluated} suppliers were automatically reevaluated.`);
      router.refresh();
    } catch {
      setPolicyError("The server could not be reached. Please try again.");
    } finally {
      setSavingPolicy(false);
    }
  };

  const updateUser = async (id: string, update: { role?: UserRole; isActive?: boolean }) => {
    setUserBusy(id);
    setUserError("");
    setUserNotice("");
    try {
      const response = await apiFetch(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(update) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setUserError(data.error || "Unable to update this user.");
        return;
      }
      setUserNotice("User access updated and recorded in the audit log.");
      router.refresh();
    } catch {
      setUserError("The server could not be reached. Please try again.");
    } finally {
      setUserBusy(null);
    }
  };

  const metadataSummary = (metadata: Record<string, unknown>) => Object.entries(metadata)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .slice(0, 3)
    .map(([key, value]) => `${key.replaceAll("_", " ")}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");

  return (
    <>
      <div className="page-heading animate-in">
        <div>
          <div className="kicker">Administration</div>
          <h1>System governance</h1>
          <p>Control the risk model, user permissions, and audit visibility across the supplier due-diligence workspace.</p>
        </div>
        <div className="heading-actions"><span className="risk-badge risk-low"><ShieldCheck size={13} /> Admin-only access</span></div>
      </div>

      <section className="metrics-grid animate-in" style={{ "--delay": "70ms" }}>
        <div className="card metric-card"><div className="metric-top"><span>Active policy</span><span className="metric-icon"><SlidersHorizontal size={17} /></span></div><div className="metric-value">v{initialPolicy.version}</div><div className="metric-foot"><strong>Versioned</strong> and reproducible</div></div>
        <div className="card metric-card"><div className="metric-top"><span>Supplier evaluations</span><span className="metric-icon"><Gauge size={17} /></span></div><div className="metric-value">{supplierCount}</div><div className="metric-foot"><strong>Recomputed</strong> after policy changes</div></div>
        <div className="card metric-card"><div className="metric-top"><span>Workspace users</span><span className="metric-icon"><UsersRound size={17} /></span></div><div className="metric-value">{users.length}</div><div className="metric-foot"><strong>{users.filter((user) => user.isActive).length} active</strong> accounts</div></div>
        <div className="card metric-card"><div className="metric-top"><span>Audit events</span><span className="metric-icon"><Activity size={17} /></span></div><div className="metric-value">{audits.length}</div><div className="metric-foot"><strong>Append-only</strong> security trail</div></div>
      </section>

      <div className="workspace-tabs animate-in" style={{ "--delay": "120ms" }} role="tablist">
        <button className={`workspace-tab ${tab === "policy" ? "active" : ""}`} onClick={() => setTab("policy")}><Settings2 size={15} />Risk policy</button>
        <button className={`workspace-tab ${tab === "users" ? "active" : ""}`} onClick={() => setTab("users")}><UserCog size={15} />Users & roles</button>
        <button className={`workspace-tab ${tab === "audit" ? "active" : ""}`} onClick={() => setTab("audit")}><History size={15} />Audit log</button>
      </div>

      {tab === "policy" && (
        <div className="admin-grid animate-in">
          <form className="card form-card" onSubmit={savePolicy}>
            <div className="card-header"><div><h2>Risk model weights</h2><p>Weights must total 100%. Publishing creates a new immutable policy version.</p></div><span className={`risk-badge ${weightSum === 100 ? "risk-low" : "risk-high"}`}>{weightSum}% total</span></div>
            {policyError && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{policyError}</span></div>}
            {policyNotice && <div className="success-banner"><CheckCircle2 size={16} /><span>{policyNotice}</span></div>}
            <div className="weight-grid">
              {([
                ["documentation", "Documentation & compliance"],
                ["quality", "Quality performance"],
                ["delivery", "Delivery capability"],
                ["financial", "Financial stability"],
              ] as const).map(([key, label]) => (
                <div className="weight-card" key={key}>
                  <label htmlFor={`weight-${key}`}><span>{label}</span><span className="weight-value">{weights[key]}%</span></label>
                  <input id={`weight-${key}`} type="range" min={0} max={60} step={5} value={weights[key]} onChange={(event) => updateWeight(key, Number(event.target.value))} />
                </div>
              ))}
            </div>

            <div className="form-section-title"><Gauge size={16} /> Classification thresholds</div>
            <div className="form-grid">
              <div className="field"><label htmlFor="lowMax">Low risk maximum score</label><input id="lowMax" className="input" type="number" min={1} max={98} value={thresholds.lowMax} onChange={(event) => setThresholds({ ...thresholds, lowMax: Number(event.target.value) })} required /><span className="field-hint">Scores at or below this value are Low risk.</span></div>
              <div className="field"><label htmlFor="highMin">High risk minimum score</label><input id="highMin" className="input" type="number" min={2} max={100} value={thresholds.highMin} onChange={(event) => setThresholds({ ...thresholds, highMin: Number(event.target.value) })} required /><span className="field-hint">Scores at or above this value are High risk.</span></div>
            </div>

            <div className="form-section-title" style={{ marginTop: 26 }}><LockKeyhole size={16} /> Mandatory certifications by category</div>
            <div className="form-grid">
              {BUSINESS_CATEGORIES.map((category) => (
                <div className="field" key={category}><label htmlFor={`cert-${category}`}>{category}</label><input id={`cert-${category}`} className="input" value={certText[category] ?? ""} onChange={(event) => setCertText({ ...certText, [category]: event.target.value })} placeholder="ISO 9001, IATF 16949" /><span className="field-hint">Comma-separated certificate names.</span></div>
              ))}
            </div>
            <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={savingPolicy || weightSum !== 100}>{savingPolicy ? <LoaderCircle size={17} className="sending-spinner" /> : <Save size={17} />}{savingPolicy ? "Publishing & reevaluating…" : "Publish policy version"}</button></div>
          </form>

          <aside className="stack">
            <section className="card card-pad">
              <div className="card-header"><div><h2>Current policy snapshot</h2><p>Version v{initialPolicy.version} is active in the engine.</p></div></div>
              <div className="risk-summary-card"><p>Every supplier risk evaluation stores the policy version, factor contributions, evidence signals, hard gates, and explanation used at calculation time. Existing decisions retain their original policy context.</p></div>
              <div className="info-grid" style={{ marginTop: 14 }}>
                <div className="info-cell"><span>Low risk</span><strong>0 – {initialPolicy.thresholds.lowMax}</strong></div>
                <div className="info-cell"><span>High risk</span><strong>{initialPolicy.thresholds.highMin} – 100</strong></div>
                <div className="info-cell"><span>Hard gates</span><strong>Always High</strong></div>
                <div className="info-cell"><span>Repeated complaints</span><strong>Minimum Medium</strong></div>
              </div>
            </section>
            <section className="card card-pad">
              <div className="card-header"><div><h2>Policy change safeguards</h2><p>Built into the admin API.</p></div></div>
              <div className="capability-list">
                <div className="capability"><span className="capability-icon"><CheckCircle2 size={14} /></span><div><strong>Weight validation</strong><span>Weights must total exactly 100%.</span></div></div>
                <div className="capability"><span className="capability-icon"><CheckCircle2 size={14} /></span><div><strong>Automatic reevaluation</strong><span>All supplier scores recalculate after publishing.</span></div></div>
                <div className="capability"><span className="capability-icon"><CheckCircle2 size={14} /></span><div><strong>Versioned audit event</strong><span>Old and new policy values are recorded.</span></div></div>
              </div>
            </section>
          </aside>
        </div>
      )}

      {tab === "users" && (
        <div className="admin-grid animate-in">
          <section className="card card-pad">
            <div className="card-header"><div><h2>Users and role permissions</h2><p>Managers perform procurement decisions. Administrators manage policy, users, and audit visibility.</p></div></div>
            {userError && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{userError}</span></div>}
            {userNotice && <div className="success-banner"><CheckCircle2 size={16} /><span>{userNotice}</span></div>}
            <div className="user-list">
              {users.map((user) => (
                <div className="user-row" key={user.id}>
                  <span className="user-avatar" style={{ background: "#edf3f8", color: "#46637a" }}>{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                  <div className="user-row-main"><strong>{user.name} {user.id === currentUserId && <span className="tag" style={{ marginLeft: 5 }}>You</span>}</strong><span>{user.email} · {user.isActive ? "Active" : "Inactive"} · joined {formatDate(user.createdAt)}</span></div>
                  <div className="user-actions">
                    <select className="select" style={{ width: 118, padding: "7px 9px", fontSize: 12 }} value={roleDrafts[user.id] ?? user.role} onChange={(event) => setRoleDrafts({ ...roleDrafts, [user.id]: event.target.value as UserRole })} aria-label={`Role for ${user.name}`}>
                      <option value="manager">Manager</option><option value="admin">Admin</option>
                    </select>
                    <button className="btn btn-ghost btn-sm" disabled={userBusy === user.id || roleDrafts[user.id] === user.role} onClick={() => void updateUser(user.id, { role: roleDrafts[user.id] })}>Save role</button>
                    <button className={`btn btn-sm ${user.isActive ? "btn-danger" : "btn-success"}`} disabled={userBusy === user.id || (user.id === currentUserId && user.isActive)} onClick={() => void updateUser(user.id, { isActive: !user.isActive })}>{user.isActive ? "Deactivate" : "Activate"}</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <aside className="card card-pad">
            <div className="card-header"><div><h2>Access matrix</h2><p>Strict server-side authorization.</p></div></div>
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Capability</th><th>Manager</th><th>Admin</th></tr></thead><tbody>
              <tr><td>Register supplier</td><td><CheckCircle2 size={15} color="#0a9575" /></td><td><CheckCircle2 size={15} color="#0a9575" /></td></tr>
              <tr><td>Verify documents</td><td><CheckCircle2 size={15} color="#0a9575" /></td><td><CheckCircle2 size={15} color="#0a9575" /></td></tr>
              <tr><td>Record assessment</td><td><CheckCircle2 size={15} color="#0a9575" /></td><td><CheckCircle2 size={15} color="#0a9575" /></td></tr>
              <tr><td>Approve / reject</td><td><CheckCircle2 size={15} color="#0a9575" /></td><td><CircleAlert size={15} color="#b97812" /></td></tr>
              <tr><td>Edit risk policy</td><td><CircleAlert size={15} color="#b97812" /></td><td><CheckCircle2 size={15} color="#0a9575" /></td></tr>
              <tr><td>Manage users</td><td><CircleAlert size={15} color="#b97812" /></td><td><CheckCircle2 size={15} color="#0a9575" /></td></tr>
            </tbody></table></div>
          </aside>
        </div>
      )}

      {tab === "audit" && (
        <section className="card card-pad animate-in">
          <div className="card-header"><div><h2>Security and decision audit log</h2><p>Latest {audits.length} authentication, record, policy, workflow, and AI-tool events.</p></div><History size={19} color="#71859a" /></div>
          <div className="audit-list">
            {audits.map((item) => (
              <div className="audit-row" key={item.id}>
                <span className="audit-dot" />
                <div className="audit-copy"><strong>{humanizeAction(item.action)}</strong><span>{item.actorName || "System / unauthenticated"} · {item.entityType}{item.entityId ? ` #${item.entityId.slice(0, 8)}` : ""}{metadataSummary(item.metadata) ? ` · ${metadataSummary(item.metadata)}` : ""}</span></div>
                <span className="audit-time" title={formatDate(item.createdAt, true)}>{timeAgo(item.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
