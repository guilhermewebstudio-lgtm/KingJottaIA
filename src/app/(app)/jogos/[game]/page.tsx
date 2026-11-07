import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/session";
import { computeStats, GAMES, isGameSlug, outcomeLabel, type Frequency } from "@/lib/games";
import { getRecent, getValues } from "@/lib/results";
import { ResultChip } from "@/components/ResultChip";
import { ResultsAdmin } from "@/components/ResultsAdmin";
import { GameArt } from "@/components/GameArt";
import { AutoRefresh } from "@/components/AutoRefresh";
import { getBetmindStatus } from "@/lib/betmind";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  return { title: isGameSlug(game) ? GAMES[game].name : "Jogo" };
}

const fmt = (n: number) => n.toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

function FreqRow({ f }: { f: Frequency }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{f.label}</span>
        <span className="tabular-nums text-muted">
          {f.count} · <span className="text-text">{fmt(f.pct)}%</span>
          {f.expectedPct !== undefined && <span className="ml-1.5 text-xs">(teórico {fmt(f.expectedPct)}%)</span>}
        </span>
      </div>
      <div className="bar mt-1.5"><span style={{ width: `${Math.min(100, f.pct)}%` }} /></div>
    </li>
  );
}

export default async function GamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isGameSlug(game)) notFound();
  const user = await requireActive();

  const def = GAMES[game];
  const values = getValues(game);
  const stats = computeStats(game, values);
  const recent = getRecent(game, 60);
  const isAdmin = user.role === "admin";
  const mainFreqs = game === "immersive-roulette" ? [] : stats.frequencies;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      {getBetmindStatus().enabled && <AutoRefresh seconds={10} />}
      <div className="page-enter space-y-6">
        <Link href="/dashboard" className="text-sm text-muted hover:text-orange2">← Jogos</Link>

        <div className="card card-glow overflow-hidden">
          <div className="grid sm:grid-cols-[minmax(0,15rem)_1fr]">
            <div className="hidden aspect-[16/9] border-r border-line sm:block sm:aspect-auto"><GameArt game={game} /></div>
            <div className="p-5 sm:p-6">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{def.name}</h1>
              <p className="text-muted">{def.tagline}</p>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <Stat label="Rondas" value={String(stats.total)} />
                <Stat
                  label="Sequência atual"
                  value={stats.streak ? `${stats.streak.length}× ${outcomeLabel(game, stats.streak.value)}` : "—"}
                />
                <Stat
                  label="Maior sequência"
                  value={
                    Object.keys(stats.longest).length
                      ? (() => {
                          const [k, n] = Object.entries(stats.longest).sort((a, b) => b[1] - a[1])[0];
                          return `${n}× ${outcomeLabel(game, k)}`;
                        })()
                      : "—"
                  }
                />
              </div>
              <div className="mt-5">
                <div className="scanbar" aria-hidden="true" />
                <p className="mt-2 text-xs text-muted">Estatísticas descritivas · atualizadas com os {stats.total} resultados introduzidos</p>
              </div>
            </div>
          </div>
        </div>

        <aside className="rounded-xl border border-warn/30 bg-warn/[0.06] p-4 text-sm leading-relaxed text-[#f5dfa6]">
          <strong>Isto não é um sinal.</strong> Cada ronda é independente: ter saído a mesma opção várias vezes seguidas não torna
          nenhuma opção mais provável na seguinte. A KingJA mostra o que aconteceu, não o que vai acontecer.
          {stats.total > 0 && stats.total < 50 && " Com poucas rondas, as percentagens variam muito e não dizem quase nada."}
        </aside>

        <section className="card p-5">
          <h2 className="font-bold">Últimos resultados</h2>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Ainda não há resultados introduzidos para este jogo.</p>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted">Do mais recente (esquerda) para o mais antigo.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {recent.map((r, i) => (
                  <ResultChip key={r.id} game={game} value={r.value} delay={i * 12} />
                ))}
              </div>
            </>
          )}
        </section>

        {stats.total > 0 && (
          <div className="grid gap-5 md:grid-cols-2">
            {mainFreqs.length > 0 && (
              <section className="card p-5">
                <h2 className="font-bold">Distribuição</h2>
                <ul className="mt-4 space-y-4">{mainFreqs.map((f) => <FreqRow key={f.key} f={f} />)}</ul>
              </section>
            )}
            {stats.extra.map((block) => (
              <section key={block.title} className="card p-5">
                <h2 className="font-bold">{block.title}</h2>
                <ul className="mt-4 space-y-4">{block.items.map((f) => <FreqRow key={f.key} f={f} />)}</ul>
              </section>
            ))}
          </div>
        )}

        {game === "immersive-roulette" && stats.total > 0 && (
          <p className="text-xs text-muted">O 0 não pertence a nenhuma dúzia nem coluna: conta apenas como “Verde (0)”.</p>
        )}

        {isAdmin && <ResultsAdmin game={game} hint={def.inputHint} example={def.inputExample} />}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-black/25 p-3">
      <div className="text-lg font-bold tabular-nums sm:text-xl">{value}</div>
      <div className="mt-0.5 text-[0.7rem] uppercase tracking-wide text-muted">{label}</div>
    </div>
  );
}
