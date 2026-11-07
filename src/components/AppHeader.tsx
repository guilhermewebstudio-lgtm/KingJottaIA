import Link from "next/link";
import { Logo } from "./Logo";
import { SubmitButton } from "./SubmitButton";
import { logoutAction } from "@/app/actions";
import type { User } from "@/lib/accounts";

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/dashboard" aria-label="KingJA – início">
          <Logo size={32} />
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-ghost btn-sm">Admin</Link>
          )}
          <span className="hidden max-w-[14rem] truncate text-muted sm:inline">{user.email}</span>
          <form action={logoutAction}>
            <SubmitButton className="btn btn-ghost btn-sm">Sair</SubmitButton>
          </form>
        </nav>
      </div>
    </header>
  );
}
