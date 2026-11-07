import { RESPONSIBLE_NOTICE } from "@/lib/games";

export function Notice({ compact = false }: { compact?: boolean }) {
  return (
    <aside
      className={`rounded-xl border border-line bg-white/[0.02] text-muted ${compact ? "p-3 text-xs" : "p-4 text-sm"} leading-relaxed`}
    >
      <p>
        <strong className="text-silver">18+ · Jogo responsável.</strong> {RESPONSIBLE_NOTICE}
      </p>
    </aside>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6">
      <Notice compact />
      <p className="mt-4 text-center text-xs text-muted/70">
        KingJA não recolhe dados bancários nem de cartões. Se o jogo deixar de ser divertido, procura ajuda.
      </p>
    </footer>
  );
}
