import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { logoutAction } from "@/app/actions";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Estado do acesso" };
export const dynamic = "force-dynamic";

export default async function AccessPage() {
  const user = await requireUser();
  if (user.status === "ativo") redirect("/dashboard");

  const blocked = user.status === "bloqueado";
  return (
    <AuthShell
      title={blocked ? "Acesso suspenso" : "A aguardar aprovação"}
      subtitle={user.email}
    >
      <div className="space-y-5">
        <span className={`badge ${blocked ? "badge-bloqueado" : "badge-pendente"}`}>{blocked ? "Bloqueado" : "Pendente"}</span>
        <p className="text-sm leading-relaxed text-muted">
          {blocked
            ? "O teu acesso à KingJA foi retirado pela equipa de administração. Se achas que é um engano, contacta a equipa."
            : "A tua conta foi criada. Assim que a equipa confirmar as condições de acesso, poderás utilizar a plataforma. Podes fechar esta página e voltar mais tarde."}
        </p>
        <form action={logoutAction}>
          <SubmitButton className="btn btn-ghost w-full">Terminar sessão</SubmitButton>
        </form>
      </div>
    </AuthShell>
  );
}
