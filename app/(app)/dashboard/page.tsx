import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileWarning,
  Gauge,
  Plus,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { CountUp } from "@/components/CountUp";
import { RiskBadge, StatusBadge } from "@/components/RiskBadge";
import { requireUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/data";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await getDashboardData();
  const { metrics, riskDistribution, categories } = data;
  const totalRisk = Math.max(1, riskDistribution.low + riskDistribution.medium + riskDistribution.high);
  const lowDeg = (riskDistribution.low / totalRisk) * 360;
  const mediumDeg = lowDeg + (riskDistribution.medium / totalRisk) * 360;
  const approvedRate = metrics.total ? Math.round((metrics.approved / metrics.total) * 100) : 0;

  return (
    <>
      <div className="page-heading animate-in">
        <div>
          <div className="kicker">Command center</div>
          <h1>Good morning, {user.name.split(" ")[0]}.</h1>
          <p>Here is the live risk picture across your supplier network, with the decisions that need attention first.</p>
        </div>
        <div className="heading-actions">
          <Link href="/assistant" className="btn btn-ghost"><Sparkles size={16} /> Ask the copilot</Link>
          <Link href="/suppliers/new" className="btn btn-primary"><Plus size={17} /> Register supplier</Link>
        </div>
      </div>

      <section className="metrics-grid" aria-label="Supplier portfolio metrics">
        <div className="card metric-card card-hover animate-in" style={{ "--delay": "80ms", "--metric-color": "#315fbd", "--metric-bg": "#eef4ff", "--metric-glow": "rgba(61,125,242,.09)" } as React.CSSProperties}>
          <div className="metric-top"><span>Total suppliers</span><span className="metric-icon"><Building2 size={17} /></span></div>
          <div className="metric-value"><CountUp value={metrics.total} /></div>
          <div className="metric-foot"><strong>Active portfolio</strong> across {categories.length} categories</div>
        </div>
        <div className="card metric-card card-hover animate-in" style={{ "--delay": "150ms", "--metric-color": "#0a8a6b", "--metric-bg": "#e8f8f3", "--metric-glow": "rgba(20,195,162,.1)" } as React.CSSProperties}>
          <div className="metric-top"><span>Approved suppliers</span><span className="metric-icon"><CheckCircle2 size={17} /></span></div>
          <div className="metric-value"><CountUp value={metrics.approved} /></div>
          <div className="metric-foot"><strong>{approvedRate}% approval rate</strong> in current portfolio</div>
        </div>
        <div className="card metric-card card-hover animate-in" style={{ "--delay": "220ms", "--metric-color": "#b4720a", "--metric-bg": "#fff3dd", "--metric-glow": "rgba(229,170,73,.12)" } as React.CSSProperties}>
          <div className="metric-top"><span>Pending decisions</span><span className="metric-icon"><Clock3 size={17} /></span></div>
          <div className="metric-value"><CountUp value={metrics.pending} /></div>
          <div className="metric-foot"><strong>Review queue</strong> includes document requests</div>
        </div>
        <div className="card metric-card card-hover animate-in" style={{ "--delay": "290ms", "--metric-color": "#bd3441", "--metric-bg": "#feecef", "--metric-glow": "rgba(204,63,75,.1)" } as React.CSSProperties}>
          <div className="metric-top"><span>Open high-risk</span><span className="metric-icon"><ShieldAlert size={17} /></span></div>
          <div className="metric-value"><CountUp value={metrics.highRisk} /></div>
          <div className="metric-foot"><strong>Requires review</strong> before approval</div>
        </div>
      </section>

      <div className="dashboard-grid">
        <div className="stack">
          <section className="card card-pad animate-in" style={{ "--delay": "330ms" }}>
            <div className="card-header">
              <div><h2>Portfolio risk distribution</h2><p>Current classifications across all registered suppliers.</p></div>
              <Link href="/suppliers" className="section-link">View directory <ChevronRight size={14} /></Link>
            </div>
            <div className="risk-overview">
              <div className="donut-wrap">
                <div className="donut-chart" style={{ background: `conic-gradient(#2bc4a2 0 ${lowDeg}deg, #e5aa49 ${lowDeg}deg ${mediumDeg}deg, #e45865 ${mediumDeg}deg 360deg)` }}>
                  <div className="donut-center"><strong><CountUp value={metrics.avgRisk} /></strong><span>avg risk</span></div>
                </div>
                <div className="donut-caption"><Gauge size={14} /> {metrics.avgConfidence}% avg confidence</div>
              </div>
              <div className="chart-legend" style={{ flex: 1 }}>
                <div className="legend-row"><span className="legend-label">Low risk</span><div className="legend-track"><div className="legend-fill low" style={{ "--bar-width": `${(riskDistribution.low / totalRisk) * 100}%` } as React.CSSProperties} /></div><span className="legend-value">{riskDistribution.low}</span></div>
                <div className="legend-row"><span className="legend-label">Medium risk</span><div className="legend-track"><div className="legend-fill medium" style={{ "--bar-width": `${(riskDistribution.medium / totalRisk) * 100}%` } as React.CSSProperties} /></div><span className="legend-value">{riskDistribution.medium}</span></div>
                <div className="legend-row"><span className="legend-label">High risk</span><div className="legend-track"><div className="legend-fill high" style={{ "--bar-width": `${(riskDistribution.high / totalRisk) * 100}%` } as React.CSSProperties} /></div><span className="legend-value">{riskDistribution.high}</span></div>
                <div className="divider" />
                <div className="portfolio-stat-row"><span><TrendingUp size={15} /> Average portfolio risk</span><strong>{metrics.avgRisk}/100</strong></div>
                <div className="portfolio-stat-row"><span><FileWarning size={15} /> Evidence confidence</span><strong>{metrics.avgConfidence}%</strong></div>
              </div>
            </div>
          </section>

          <section className="card card-pad animate-in" style={{ "--delay": "400ms" }}>
            <div className="card-header">
              <div><h2>Priority review queue</h2><p>Open suppliers with risk gates or requested evidence.</p></div>
              <Link href="/suppliers?status=pending" className="section-link">Open queue <ChevronRight size={14} /></Link>
            </div>
            {data.attention.length ? (
              <div className="attention-list">
                {data.attention.map((supplier) => (
                  <Link key={supplier.id} href={`/suppliers/${supplier.id}`} className="attention-item">
                    <span className={`attention-score ${supplier.riskLevel}`}>{supplier.riskScore}</span>
                    <div className="attention-copy">
                      <strong>{supplier.name}</strong>
                      <span>{supplier.hardGates[0] || (supplier.status === "additional_documents" ? "Additional documents requested" : `${supplier.businessCategory} · ${supplier.location}`)}</span>
                    </div>
                    <StatusBadge status={supplier.status} />
                    <ChevronRight size={16} color="#91a1b2" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="empty-state"><CheckCircle2 size={30} /><strong>The review queue is clear</strong>No open high-risk or document-request suppliers.</div>
            )}
          </section>

          <section className="card card-pad animate-in" style={{ "--delay": "470ms" }}>
            <div className="card-header">
              <div><h2>Recently updated suppliers</h2><p>Latest changes across assessments, evidence, and decisions.</p></div>
              <Link href="/suppliers" className="section-link">All suppliers <ArrowRight size={14} /></Link>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Supplier</th><th>Category</th><th>Risk</th><th>Status</th><th>Updated</th><th /></tr></thead>
                <tbody>
                  {data.recent.map((supplier) => (
                    <tr key={supplier.id}>
                      <td><div className="supplier-cell"><span className="supplier-avatar">{supplier.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><div><strong>{supplier.name}</strong><span>{supplier.location}</span></div></div></td>
                      <td>{supplier.businessCategory}</td>
                      <td><RiskBadge level={supplier.riskLevel} compact /></td>
                      <td><StatusBadge status={supplier.status} /></td>
                      <td style={{ color: "var(--muted)" }}>{timeAgo(supplier.updatedAt)}</td>
                      <td><Link href={`/suppliers/${supplier.id}`} aria-label={`Open ${supplier.name}`} style={{ color: "#8495a6" }}><ChevronRight size={17} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card card-pad animate-in" style={{ "--delay": "370ms" }}>
            <div className="card-header"><div><h2>Category exposure</h2><p>Supplier count and open risk by category.</p></div></div>
            <div className="category-grid">
              {categories.map((category) => (
                <Link key={category.category} href={`/suppliers?category=${encodeURIComponent(category.category)}`} className="category-item">
                  <strong>{category.category}</strong>
                  <span>{category.total} suppliers · {category.high} high risk</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card card-pad animate-in" style={{ "--delay": "430ms" }}>
            <div className="card-header"><div><h2>Decision health</h2><p>Portfolio state at a glance.</p></div></div>
            <div className="chart-legend">
              <div className="legend-row"><span className="legend-label">Approved</span><div className="legend-track"><div className="legend-fill low" style={{ "--bar-width": `${approvedRate}%` } as React.CSSProperties} /></div><span className="legend-value">{metrics.approved}</span></div>
              <div className="legend-row"><span className="legend-label">In review</span><div className="legend-track"><div className="legend-fill medium" style={{ "--bar-width": `${metrics.total ? (metrics.pending / metrics.total) * 100 : 0}%` } as React.CSSProperties} /></div><span className="legend-value">{metrics.pending}</span></div>
              <div className="legend-row"><span className="legend-label">Rejected</span><div className="legend-track"><div className="legend-fill high" style={{ "--bar-width": `${metrics.total ? (data.all.filter((item) => item.status === "rejected").length / metrics.total) * 100 : 0}%` } as React.CSSProperties} /></div><span className="legend-value">{data.all.filter((item) => item.status === "rejected").length}</span></div>
            </div>
          </section>

          <section className="copilot-cta animate-in" style={{ "--delay": "500ms" }}>
            <span className="copilot-cta-icon"><Bot size={20} /></span>
            <h2>Ask your risk copilot</h2>
            <p>Query the portfolio, inspect risk drivers, or register a supplier with live tool calls.</p>
            <Link href="/assistant" className="btn btn-primary btn-full"><Sparkles size={15} /> Open Risk Copilot</Link>
          </section>
        </aside>
      </div>
    </>
  );
}
