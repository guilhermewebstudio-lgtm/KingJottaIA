import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Notice";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administração" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const links = [
    ["/admin", "Resumo"],
    ["/admin/utilizadores", "Utilizadores"],
    ["/admin/auditoria", "Auditoria"],
    ["/dashboard", "Ver jogos"],
  ] as const;
  return (
    <>
      <AppHeader user={user} />
      <div className="mx-auto w-full max-w-5xl px-4 pt-5">
        <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Administração">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="btn btn-ghost btn-sm whitespace-nowrap">{label}</Link>
          ))}
        </nav>
      </div>
      {children}
      <Footer />
    </>
  );
}
