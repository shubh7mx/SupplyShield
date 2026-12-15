"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bot,
  Building2,
  ChevronRight,
  CircleUserRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/types";

const NAV = [
  { href: "/dashboard", label: "Command center", icon: LayoutDashboard },
  { href: "/suppliers", label: "Suppliers", icon: Building2 },
  { href: "/assistant", label: "Risk copilot", icon: Bot },
];

function getCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

export function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const logout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "x-csrf-token": getCookie("supply_csrf") },
    });
    router.replace("/login");
    router.refresh();
  };

  const initials = user.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="app-frame">
      {open && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <span className="brand-mark"><ShieldCheck size={22} strokeWidth={2.3} /></span>
          <div>
            <strong>SupplyShield</strong>
            <span>Due diligence OS</span>
          </div>
          <button className="icon-button sidebar-close" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Primary navigation">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={`nav-item ${active ? "active" : ""}`}>
                <Icon size={18} strokeWidth={2} />
                <span>{item.label}</span>
                {active && <ChevronRight size={15} className="nav-chevron" />}
              </Link>
            );
          })}
          {user.role === "admin" && (
            <Link href="/admin" className={`nav-item ${pathname.startsWith("/admin") ? "active" : ""}`}>
              <Settings2 size={18} strokeWidth={2} />
              <span>Admin console</span>
              {pathname.startsWith("/admin") && <ChevronRight size={15} className="nav-chevron" />}
            </Link>
          )}
        </nav>

        <div className="sidebar-insight">
          <div className="sidebar-insight-icon"><Sparkles size={16} /></div>
          <p><strong>Explainable by design</strong><br />Every score is traceable to policy, evidence, and human decisions.</p>
        </div>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="user-avatar">{initials}</span>
            <div className="user-meta">
              <strong>{user.name}</strong>
              <span>{user.role === "admin" ? "Administrator" : "Procurement manager"}</span>
            </div>
          </div>
          <button className="icon-button logout-button" onClick={logout} disabled={loggingOut} aria-label="Sign out" title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="topbar-context">
            <span className="live-dot" />
            Live procurement intelligence
          </div>
          <div className="topbar-actions">
            <Link href="/assistant" className="topbar-icon-btn" aria-label="Open risk copilot" title="Ask copilot"><Sparkles size={17} /></Link>
            <Link href="/suppliers/new" className="topbar-icon-btn primary" aria-label="Register supplier" title="Register supplier"><Plus size={18} /></Link>
            <span className="topbar-avatar" title={`${user.name} (${user.role})`}><CircleUserRound size={20} /></span>
          </div>
        </header>
        <main className="page-shell">{children}</main>
      </div>
    </div>
  );
}
