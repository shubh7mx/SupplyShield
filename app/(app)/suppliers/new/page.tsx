import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SupplierCreateForm } from "@/components/SupplierCreateForm";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NewSupplierPage() {
  await requireUser();
  return (
    <>
      <div className="page-heading animate-in">
        <div>
          <Link href="/suppliers" className="section-link" style={{ marginBottom: 14 }}><ArrowLeft size={14} /> Back to directory</Link>
          <div className="kicker">Supplier onboarding</div>
          <h1>Register a new supplier</h1>
          <p>Create the supplier record first. Statutory documents and performance evidence can be added on the supplier workspace.</p>
        </div>
      </div>
      <SupplierCreateForm />
    </>
  );
}
