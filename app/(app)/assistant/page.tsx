import { AssistantChat } from "@/components/AssistantChat";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const user = await requireUser();
  return <AssistantChat userName={user.name} />;
}
