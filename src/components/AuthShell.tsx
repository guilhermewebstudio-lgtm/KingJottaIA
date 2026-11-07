import Link from "next/link";
import { Logo, LogoSymbol } from "./Logo";
import { Notice } from "./Notice";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="page-enter">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="animate-float mb-4">
            <LogoSymbol size={84} glow />
          </div>
          <Link href="/" aria-label="KingJA">
            <Logo size={34} />
          </Link>
        </div>

        <section className="card card-glow p-6 sm:p-7">
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </section>

        {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
        <div className="mt-8">
          <Notice compact />
        </div>
      </div>
    </main>
  );
}
