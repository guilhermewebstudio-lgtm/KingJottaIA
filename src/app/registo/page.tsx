import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { RegisterForm } from "@/components/forms";

export const metadata = { title: "Criar conta" };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Criar conta"
      subtitle="Depois de registares, a equipa tem de aprovar o teu acesso."
      footer={
        <>
          Já tens conta? <Link href="/login" className="font-semibold text-orange2 hover:underline">Entrar</Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
