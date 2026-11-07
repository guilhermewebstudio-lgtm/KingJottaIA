import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ResetForm } from "@/components/forms";

export const metadata = { title: "Nova password" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Nova password" subtitle="Escolhe uma password nova para a tua conta.">
      {token ? (
        <ResetForm token={token} />
      ) : (
        <p className="text-sm text-muted">
          Link inválido. <Link href="/recuperar" className="font-semibold text-orange2 hover:underline">Pedir um novo</Link>.
        </p>
      )}
    </AuthShell>
  );
}
