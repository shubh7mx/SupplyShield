import assert from "node:assert/strict";
import postgres from "postgres";

const base = "http://localhost:3000";

function cookieJar() {
  const values = new Map();
  return {
    absorb(response) {
      for (const raw of response.headers.getSetCookie?.() ?? []) {
        const [pair] = raw.split(";");
        const index = pair.indexOf("=");
        if (index > 0) values.set(pair.slice(0, index), pair.slice(index + 1));
      }
    },
    header() {
      return [...values.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
    },
    get(name) { return values.get(name) ?? ""; },
    has(predicate) { return [...values.keys()].some(predicate); },
  };
}

async function call(path, { jar, csrf, method = "GET", body, redirect = "follow" } = {}) {
  const headers = {};
  if (jar?.header()) headers.cookie = jar.header();
  if (body !== undefined) headers["content-type"] = "application/json";
  if (csrf) headers["x-csrf-token"] = csrf;
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect,
  });
  jar?.absorb(response);
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* HTML response */ }
  return { response, status: response.status, text, json };
}

async function login(email, password) {
  const jar = cookieJar();
  const result = await call("/api/auth/login", { jar, method: "POST", body: { email, password } });
  assert.equal(result.status, 200, `login failed: ${result.text}`);
  assert.ok(
    jar.get("supply_session") || jar.has((name) => name.startsWith("sb-") && name.includes("-auth-token")),
    "No authenticated session cookie was set",
  );
  assert.ok(jar.get("supply_csrf"));
  return { jar, csrf: jar.get("supply_csrf") };
}

const checks = [];
const check = (name) => checks.push(name);
const createdSupplierIds = [];

const landing = await call("/login");
assert.equal(landing.status, 200);
assert.match(landing.text, /SupplyShield/);
assert.equal(landing.response.headers.get("x-frame-options"), "DENY");
check("login page and security headers");

const manager = await login("manager@supplyshield.demo", "Manager123!");
const dashboard = await call("/dashboard", { jar: manager.jar });
assert.equal(dashboard.status, 200);
assert.match(dashboard.text, /Command center/);
check("manager login, cookies, and dashboard");

const list = await call("/api/suppliers", { jar: manager.jar });
assert.equal(list.status, 200);
assert.ok(list.json.suppliers.length >= 12);
check("seeded supplier directory");

const noCsrf = await call("/api/suppliers", {
  jar: manager.jar,
  method: "POST",
  body: { name: "Blocked", contactName: "Bad Actor", contactEmail: "bad@example.com", contactPhone: "+91 9999999999", registrationNumber: `NO-CSRF-${Date.now()}`, businessCategory: "Other", location: "Pune" },
});
assert.equal(noCsrf.status, 403);
check("CSRF rejection");

const created = await call("/api/suppliers", {
  jar: manager.jar,
  csrf: manager.csrf,
  method: "POST",
  body: {
    name: "E2E Verification Components", contactName: "Test Reviewer", contactEmail: "review@example.com",
    contactPhone: "+91 9876543210", registrationNumber: `E2E-${Date.now()}`,
    businessCategory: "Electronic Components", location: "Pune, Maharashtra",
  },
});
assert.equal(created.status, 201, created.text);
const supplierId = created.json.id;
createdSupplierIds.push(supplierId);
let detail = await call(`/api/suppliers/${supplierId}`, { jar: manager.jar });
assert.equal(detail.json.supplier.riskLevel, "high");
assert.ok(detail.json.supplier.hardGates.length >= 2);
check("supplier registration with initial hard gates");

const documentWorkspace = await call(`/suppliers/${supplierId}?tab=documents`, { jar: manager.jar });
assert.equal(documentWorkspace.status, 200);
assert.match(documentWorkspace.text, /Document verification/);
assert.match(documentWorkspace.text, /GST registration/);
assert.match(documentWorkspace.text, /Business licence/);
assert.match(documentWorkspace.text, /Mandatory certifications/);
check("direct document-verification workspace for GST, licence, and certifications");

const documents = await call(`/api/suppliers/${supplierId}/documents`, {
  jar: manager.jar, csrf: manager.csrf, method: "PUT",
  body: {
    gstSubmitted: true, gstNumber: "27ABCDE1234F1Z5", gstVerified: true, gstExpiry: "2030-12-31",
    businessLicenseSubmitted: true, businessLicenseNumber: "MH-E2E-001", businessLicenseVerified: true, businessLicenseExpiry: "2030-12-31",
    certifications: [
      { name: "ISO 9001", submitted: true, verified: true, expiryDate: "2030-12-31" },
      { name: "IATF 16949", submitted: true, verified: true, expiryDate: "2030-12-31" },
      { name: "RoHS", submitted: true, verified: true, expiryDate: "2030-12-31" },
    ],
  },
});
assert.equal(documents.status, 200, documents.text);
detail = await call(`/api/suppliers/${supplierId}`, { jar: manager.jar });
assert.equal(detail.json.supplier.hardGates.length, 0);
check("document verification and risk recalculation");

const assessment = await call(`/api/suppliers/${supplierId}/assessment`, {
  jar: manager.jar, csrf: manager.csrf, method: "PUT",
  body: {
    deliveryCapacityMet: true, onTimeDeliveryRate: 96, leadTimeDays: 11,
    qualityRating: 4.7, qualityComplaints12m: 0, repeatComplaints: false,
    financialStability: 4.6, complianceStatus: "compliant", notes: "E2E verified assessment",
  },
});
assert.equal(assessment.status, 200, assessment.text);
assert.equal(assessment.json.risk.level, "low");
detail = await call(`/api/suppliers/${supplierId}`, { jar: manager.jar });
assert.ok(detail.json.supplier.riskScore < 30);
assert.equal(detail.json.supplier.confidence, 100);
check("assessment, low-risk classification, and 100% confidence");

const approved = await call(`/api/suppliers/${supplierId}/decision`, {
  jar: manager.jar, csrf: manager.csrf, method: "POST",
  body: { decision: "approved", comment: "Evidence reviewed and supplier approved for trial orders.", overrideReason: "", requestedItems: [] },
});
assert.equal(approved.status, 200, approved.text);
const finalAgain = await call(`/api/suppliers/${supplierId}/decision`, {
  jar: manager.jar, csrf: manager.csrf, method: "POST",
  body: { decision: "rejected", comment: "Duplicate decision should be blocked.", overrideReason: "", requestedItems: [] },
});
assert.equal(finalAgain.status, 400);
check("manager approval and final-state guard");

const highRiskCreated = await call("/api/suppliers", {
  jar: manager.jar, csrf: manager.csrf, method: "POST",
  body: {
    name: "E2E High Risk Supplier", contactName: "Risk Contact", contactEmail: "risk@example.com",
    contactPhone: "+91 9988776655", registrationNumber: `E2E-HIGH-${Date.now()}`,
    businessCategory: "Raw Materials", location: "Raipur, Chhattisgarh",
  },
});
const highId = highRiskCreated.json.id;
createdSupplierIds.push(highId);
const missingOverride = await call(`/api/suppliers/${highId}/decision`, {
  jar: manager.jar, csrf: manager.csrf, method: "POST",
  body: { decision: "approved", comment: "Attempt approval without exception.", overrideReason: "", requestedItems: [] },
});
assert.equal(missingOverride.status, 400);
const withOverride = await call(`/api/suppliers/${highId}/decision`, {
  jar: manager.jar, csrf: manager.csrf, method: "POST",
  body: { decision: "approved", comment: "Exception approved by procurement head.", overrideReason: "Strategic pilot with enhanced incoming inspection.", requestedItems: [] },
});
assert.equal(withOverride.status, 200, withOverride.text);
check("high-risk approval requires and records an override reason");

const copilot = await call("/api/ai/chat", {
  jar: manager.jar, csrf: manager.csrf, method: "POST",
  body: { messages: [{ role: "user", content: "Give me the portfolio overview" }] },
});
assert.equal(copilot.status, 200, copilot.text);
assert.ok(copilot.json.mode === "local" || copilot.json.mode === "openrouter");
assert.ok(copilot.json.trace.some((item) => item.name === "get_dashboard_summary" && item.ok));
check(`copilot tool-call path (${copilot.json.mode})`);

const managerAdminApi = await call("/api/admin/policy", { jar: manager.jar });
assert.equal(managerAdminApi.status, 403);
check("manager blocked from admin API");

const admin = await login("admin@supplyshield.demo", "Admin123!");
const adminPage = await call("/admin", { jar: admin.jar });
assert.equal(adminPage.status, 200);
assert.match(adminPage.text, /System governance/);
const policyResult = await call("/api/admin/policy", { jar: admin.jar });
assert.equal(policyResult.status, 200);
const adminDecision = await call(`/api/suppliers/${highId}/decision`, {
  jar: admin.jar, csrf: admin.csrf, method: "POST",
  body: { decision: "rejected", comment: "Admin should not be allowed to decide.", overrideReason: "", requestedItems: [] },
});
assert.equal(adminDecision.status, 403);
check("admin console and manager-only decision enforcement");

const logout = await call("/api/auth/logout", { jar: manager.jar, csrf: manager.csrf, method: "POST" });
assert.equal(logout.status, 200);
const afterLogout = await call("/api/suppliers", { jar: manager.jar });
assert.equal(afterLogout.status, 401);
check("logout revokes the server-side session");

if (process.env.DATABASE_URL && createdSupplierIds.length) {
  const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
  try {
    for (const id of createdSupplierIds) {
      await sql`DELETE FROM audit_logs WHERE entity_id = ${id}`;
      await sql`DELETE FROM suppliers WHERE id = ${id}`;
    }
  } finally {
    await sql.end({ timeout: 1 });
  }
}

console.log(`E2E checks passed (${checks.length}):`);
for (const item of checks) console.log(`- ${item}`);
