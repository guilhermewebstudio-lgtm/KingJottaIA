import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/forms";
import { adminExists } from "@/lib/accounts";
import { currentUser } from "@/lib/session";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string; admin?: string }> }) {
  const user = await currentUser();
  if (user) redirect(user.status === "ativo" ? "/dashboard" : "/acesso");
  const sp = await searchParams;
  const needsSetup = !adminExists();

  return (
    <AuthShell
      title="Entrar"
      subtitle="Acesso reservado a utilizadores autorizados."
      footer={
        <>
          Ainda não tens conta?{" "}
          <Link href="/registo" className="font-semibold text-orange2 hover:underline">Criar conta</Link>
        </>
      }
    >
      {sp.reset && <p className="mb-4 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-[#c9ffe6]">Password alterada. Já podes entrar.</p>}
      {sp.admin && <p className="mb-4 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-[#c9ffe6]">Administrador criado. Entra com a conta nova.</p>}
      {needsSetup && (
        <p className="mb-4 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-[#ffe6a8]">
          Ainda não existe administrador. <Link href="/setup" className="font-semibold underline">Configurar agora</Link>.
        </p>
      )}
      <LoginForm />
    </AuthShell>
  );
}
