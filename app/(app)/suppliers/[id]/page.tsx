import { notFound } from "next/navigation";
import { SupplierWorkspace } from "@/components/SupplierWorkspace";
import { requireUser } from "@/lib/auth";
import { getSupplierDetail } from "@/lib/data";
import { getRiskPolicy } from "@/lib/risk-service";

export const dynamic = "force-dynamic";

const WORKSPACE_TABS = ["overview", "documents", "assessment", "workflow"] as const;

export default async function SupplierDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [supplier, policy] = await Promise.all([getSupplierDetail(id), getRiskPolicy()]);
  if (!supplier) notFound();
  const requiredCertifications = policy.requiredCertifications[supplier.businessCategory] ?? policy.requiredCertifications.Other ?? [];
  const initialTab = WORKSPACE_TABS.includes(query.tab as typeof WORKSPACE_TABS[number])
    ? query.tab as typeof WORKSPACE_TABS[number]
    : "overview";

  return (
    <SupplierWorkspace
      supplier={supplier}
      user={{ id: user.id, name: user.name, role: user.role }}
      requiredCertifications={requiredCertifications}
      initialTab={initialTab}
    />
  );
}
