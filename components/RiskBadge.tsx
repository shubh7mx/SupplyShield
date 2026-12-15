import { ShieldAlert, ShieldCheck, ShieldMinus } from "lucide-react";
import type { RiskLevel, SupplierStatus } from "@/lib/types";

export function RiskBadge({ level, compact = false }: { level: RiskLevel; compact?: boolean }) {
  const Icon = level === "low" ? ShieldCheck : level === "medium" ? ShieldMinus : ShieldAlert;
  return (
    <span className={`risk-badge risk-${level}`}>
      <Icon size={compact ? 13 : 14} strokeWidth={2.2} />
      {level.charAt(0).toUpperCase() + level.slice(1)} risk
    </span>
  );
}

const STATUS_LABELS: Record<SupplierStatus, string> = {
  approved: "Approved",
  rejected: "Rejected",
  pending: "Pending review",
  additional_documents: "Documents requested",
};

export function StatusBadge({ status }: { status: SupplierStatus }) {
  return <span className={`status-badge status-${status}`}>{STATUS_LABELS[status]}</span>;
}
