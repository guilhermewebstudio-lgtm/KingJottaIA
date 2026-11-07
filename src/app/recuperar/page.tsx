import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ForgotForm } from "@/components/forms";

export const metadata = { title: "Recuperar password" };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Recuperar password"
      subtitle="Indica o email da conta e enviamos um link válido por 30 minutos."
      footer={<Link href="/login" className="font-semibold text-orange2 hover:underline">Voltar a entrar</Link>}
    >
      <ForgotForm />
    </AuthShell>
  );
}
