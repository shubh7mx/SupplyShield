import Link from "next/link";
import {
  ArrowRight,
  Building2,
  FilterX,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
} from "lucide-react";
import { RiskBadge, StatusBadge } from "@/components/RiskBadge";
import { requireUser } from "@/lib/auth";
import { listSuppliers } from "@/lib/data";
import { BUSINESS_CATEGORIES, type RiskLevel, type SupplierStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const valueOf = (value: string | string[] | undefined) => typeof value === "string" ? value : "";

export default async function SuppliersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const params = await searchParams;
  const q = valueOf(params.q);
  const category = valueOf(params.category);
  const risk = valueOf(params.risk);
  const status = valueOf(params.status);
  const suppliers = await listSuppliers({
    q: q || undefined,
    category: category || undefined,
    risk: risk || undefined,
    status: status || undefined,
  });
  const hasFilters = Boolean(q || category || risk || status);

  return (
    <>
      <div className="page-heading animate-in">
        <div>
          <div className="kicker">Supplier intelligence</div>
          <h1>Supplier directory</h1>
          <p>Search, filter, and compare every supplier by risk, verification posture, category, and approval state.</p>
        </div>
        <div className="heading-actions">
          <Link href="/suppliers/new" className="btn btn-primary"><Plus size={17} /> Register supplier</Link>
        </div>
      </div>

      <form className="card filter-bar animate-in" style={{ "--delay": "90ms" }} method="GET">
        <div className="filter-field search-field">
          <label htmlFor="q">Search supplier</label>
          <div className="search-wrap">
            <Search size={16} />
            <input id="q" name="q" className="input" defaultValue={q} placeholder="Name, registration, location…" />
          </div>
        </div>
        <div className="filter-field">
          <label htmlFor="category">Category</label>
          <select id="category" name="category" className="select" defaultValue={category}>
            <option value="">All categories</option>
            {BUSINESS_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div className="filter-field">
          <label htmlFor="risk">Risk level</label>
          <select id="risk" name="risk" className="select" defaultValue={risk}>
            <option value="">All risk levels</option>
            <option value="low">Low risk</option>
            <option value="medium">Medium risk</option>
            <option value="high">High risk</option>
          </select>
        </div>
        <div className="filter-field">
          <label htmlFor="status">Approval status</label>
          <select id="status" name="status" className="select" defaultValue={status}>
            <option value="">All statuses</option>
            <option value="pending">Pending review</option>
            <option value="additional_documents">Documents requested</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <button className="btn btn-dark" type="submit"><Search size={16} /> Filter</button>
      </form>

      <div className="directory-meta animate-in" style={{ "--delay": "150ms" }}>
        <span><strong style={{ color: "var(--text)" }}>{suppliers.length}</strong> supplier{suppliers.length === 1 ? "" : "s"} found</span>
        {hasFilters && <Link href="/suppliers" className="section-link"><FilterX size={14} /> Clear filters</Link>}
      </div>

      {suppliers.length ? (
        <section className="directory-list" aria-label="Supplier results">
          {suppliers.map((supplier, index) => {
            const initials = supplier.name.split(" ").map((part) => part[0]).slice(0, 2).join("");
            return (
              <Link
                key={supplier.id}
                href={`/suppliers/${supplier.id}`}
                className="card supplier-card card-hover animate-in"
                style={{ "--delay": `${180 + Math.min(index, 8) * 55}ms` } as React.CSSProperties}
              >
                <div className="supplier-card-top">
                  <div>
                    <h3>{supplier.name}</h3>
                    <div className="reg">{supplier.registrationNumber}</div>
                  </div>
                  <RiskBadge level={supplier.riskLevel as RiskLevel} compact />
                </div>
                <div className="supplier-card-location"><MapPin size={13} /> {supplier.location}</div>
                <div className="supplier-card-tags">
                  <span className="tag"><Building2 size={11} /> {supplier.businessCategory}</span>
                  <StatusBadge status={supplier.status as SupplierStatus} />
                </div>
                {supplier.hardGates.length > 0 && (
                  <div className="gate-chip"><ShieldAlert size={12} /> {supplier.hardGates[0]}</div>
                )}
                <div className="supplier-card-foot">
                  <div>
                    <div className="mini-score"><strong>{supplier.riskScore}</strong><span>/100 risk</span></div>
                    <div className="confidence">{supplier.confidence}% evidence confidence</div>
                  </div>
                  <span className="section-link">Open <ArrowRight size={14} /></span>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <div className="card empty-state animate-in">
          <Search size={30} />
          <strong>No suppliers match these filters</strong>
          Adjust the search text or clear the filters to see the full directory.
        </div>
      )}
    </>
  );
}
