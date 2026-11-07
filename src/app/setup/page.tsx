import { notFound } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { SetupForm } from "@/components/forms";
import { adminExists } from "@/lib/accounts";

export const metadata = { title: "Configuração inicial" };
export const dynamic = "force-dynamic";

export default function SetupPage() {
  // Depois de existir um administrador, esta página deixa de existir.
  if (adminExists()) notFound();
  return (
    <AuthShell
      title="Configuração inicial"
      subtitle="Cria a primeira conta de administrador. Precisas do SETUP_TOKEN definido no servidor."
    >
      <SetupForm />
    </AuthShell>
  );
}
