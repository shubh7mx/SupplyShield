"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Building2, CircleAlert, LoaderCircle, MapPin, Save, ShieldCheck, UserRound } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { BUSINESS_CATEGORIES } from "@/lib/types";

export function SupplierCreateForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? ""),
      contactName: String(form.get("contactName") ?? ""),
      contactEmail: String(form.get("contactEmail") ?? ""),
      contactPhone: String(form.get("contactPhone") ?? ""),
      registrationNumber: String(form.get("registrationNumber") ?? ""),
      businessCategory: String(form.get("businessCategory") ?? ""),
      location: String(form.get("location") ?? ""),
    };
    try {
      const response = await apiFetch("/api/suppliers", { method: "POST", body: JSON.stringify(payload) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Unable to register the supplier.");
        return;
      }
      router.push(`/suppliers/${data.id}?tab=documents`);
      router.refresh();
    } catch {
      setError("The server could not be reached. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="card form-card animate-in" style={{ "--delay": "100ms" }} onSubmit={submit}>
      <div className="form-notice">
        <ShieldCheck size={17} style={{ flex: "0 0 auto", marginTop: 1 }} />
        <span>Registration creates an initial High-risk classification with low confidence. You will continue directly to GST, business licence, and category-specific certification verification.</span>
      </div>
      {error && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{error}</span></div>}

      <div className="form-section-title"><Building2 size={16} /> Business identity</div>
      <div className="form-grid">
        <div className="field span-2">
          <label htmlFor="name">Legal supplier name</label>
          <input id="name" name="name" className="input" placeholder="e.g. Apex Precision Components" minLength={2} maxLength={120} required />
        </div>
        <div className="field">
          <label htmlFor="registrationNumber">Business registration number</label>
          <input id="registrationNumber" name="registrationNumber" className="input" placeholder="CIN / Udyam / company registration" minLength={5} maxLength={80} required />
        </div>
        <div className="field">
          <label htmlFor="businessCategory">Business category</label>
          <select id="businessCategory" name="businessCategory" className="select" defaultValue="Electronic Components" required>
            {BUSINESS_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <span className="field-hint">Mandatory certifications are assigned from this category.</span>
        </div>
        <div className="field span-2">
          <label htmlFor="location">Operating location</label>
          <input id="location" name="location" className="input" placeholder="City, State" minLength={2} maxLength={120} required />
        </div>
      </div>

      <div className="form-section-title" style={{ marginTop: 26 }}><UserRound size={16} /> Primary contact</div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="contactName">Contact name</label>
          <input id="contactName" name="contactName" className="input" placeholder="Full name" minLength={2} maxLength={100} required />
        </div>
        <div className="field">
          <label htmlFor="contactEmail">Contact email</label>
          <input id="contactEmail" name="contactEmail" className="input" type="email" placeholder="contact@supplier.com" maxLength={200} required />
        </div>
        <div className="field">
          <label htmlFor="contactPhone">Contact phone</label>
          <input id="contactPhone" name="contactPhone" className="input" placeholder="+91 98xxx xxxxx" minLength={6} maxLength={30} required />
        </div>
        <div className="field" style={{ alignSelf: "end" }}>
          <div className="toggle-row">
            <div className="toggle-copy"><strong>Assessment workflow</strong><span>Opens in pending review</span></div>
            <MapPin size={18} color="#0a9d83" />
          </div>
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={() => router.back()} disabled={loading}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <LoaderCircle size={17} className="sending-spinner" /> : <Save size={17} />}
          {loading ? "Creating supplier…" : "Register & verify documents"}
        </button>
      </div>
    </form>
  );
}
