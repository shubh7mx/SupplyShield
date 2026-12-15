import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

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

async function call(path, { jar, csrf, method = "GET", body } = {}) {
  const headers = {};
  if (jar?.header()) headers.cookie = jar.header();
  if (body !== undefined) headers["content-type"] = "application/json";
  if (csrf) headers["x-csrf-token"] = csrf;
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  jar?.absorb(response);
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* HTML */ }
  return { response, status: response.status, text, json };
}

async function login(email, password) {
  const jar = cookieJar();
  const result = await call("/api/auth/login", { jar, method: "POST", body: { email, password } });
  assert.equal(result.status, 200, `login failed: ${result.text}`);
  assert.ok(jar.has((name) => name.startsWith("sb-") && name.includes("-auth-token")), "Supabase auth cookie was not set");
  assert.ok(jar.get("supply_csrf"), "CSRF cookie was not set");
  return { jar, csrf: jar.get("supply_csrf") };
}

const manager = await login("manager@supplyshield.demo", "Manager123!");
console.log("PASS Supabase Auth manager login");

const dashboard = await call("/dashboard", { jar: manager.jar });
assert.equal(dashboard.status, 200);
assert.match(dashboard.text, /Command center/);
console.log("PASS authenticated dashboard from Supabase data");

const suppliers = await call("/api/suppliers", { jar: manager.jar });
assert.equal(suppliers.status, 200, suppliers.text);
assert.ok(suppliers.json.suppliers.length >= 12, `expected seeded suppliers, got ${suppliers.json.suppliers.length}`);
console.log(`PASS Supabase Postgres supplier query (${suppliers.json.suppliers.length} records)`);

const rls = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const publicRead = await rls.from("suppliers").select("id").limit(1);
assert.ok(publicRead.error || publicRead.data.length === 0, "Public Supabase key unexpectedly read supplier rows");
console.log("PASS RLS blocks public supplier reads");

const managerAdmin = await call("/api/admin/policy", { jar: manager.jar });
assert.equal(managerAdmin.status, 403);
console.log("PASS manager cannot access admin API");

const admin = await login("admin@supplyshield.demo", "Admin123!");
const adminPage = await call("/admin", { jar: admin.jar });
assert.equal(adminPage.status, 200);
assert.match(adminPage.text, /System governance/);
console.log("PASS Supabase Auth administrator access");

const copilot = await call("/api/ai/chat", {
  jar: manager.jar,
  csrf: manager.csrf,
  method: "POST",
  body: { messages: [{ role: "user", content: "Give me the portfolio overview and highlight the highest-risk suppliers." }] },
});
assert.equal(copilot.status, 200, copilot.text);
assert.equal(copilot.json.mode, "openrouter", `expected live OpenRouter mode, got ${copilot.json.mode}`);
assert.ok(copilot.json.trace?.length >= 1, "copilot did not execute a tool");
assert.ok(copilot.json.message?.length > 20, "copilot returned no useful response");
console.log(`PASS live OpenRouter tool calling (${copilot.json.trace.map((item) => item.name).join(", ")})`);

const logout = await call("/api/auth/logout", { jar: manager.jar, csrf: manager.csrf, method: "POST" });
assert.equal(logout.status, 200);
const afterLogout = await call("/api/suppliers", { jar: manager.jar });
assert.equal(afterLogout.status, 401);
console.log("PASS Supabase logout and server-side authorization");
