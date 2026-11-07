import Link from "next/link";
import { GameArt } from "@/components/GameArt";
import { requireActive } from "@/lib/session";
import { GAMES, GAME_SLUGS } from "@/lib/games";
import { getDb } from "@/lib/db";

export const metadata = { title: "Jogos" };

function roundsOf(slug: string): number {
  const r = getDb().prepare("SELECT COUNT(*) AS n FROM results WHERE game = ?").get(slug) as { n: number };
  return r.n;
}

export default async function Dashboard() {
  await requireActive();
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="page-enter">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Escolhe o <span className="text-gradient">jogo</span>
        </h1>
        <p className="mt-2 max-w-xl text-muted">
          Histórico de resultados e estatísticas descritivas de cada jogo, sempre baseadas nos dados realmente introduzidos.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {GAME_SLUGS.map((slug, i) => {
            const g = GAMES[slug];
            const n = roundsOf(slug);
            return (
              <Link
                key={slug}
                href={`/jogos/${slug}`}
                className="card card-glow tilt group block overflow-hidden"
                style={{ animationDelay: `${i * 90}ms` }}
              >
                <div className="aspect-[16/9] overflow-hidden border-b border-line">
                  <div className="h-full w-full transition-transform duration-700 group-hover:scale-105">
                    <GameArt game={slug} />
                  </div>
                </div>
                <div className="p-5">
                  <h2 className="text-lg font-bold">{g.name}</h2>
                  <p className="text-sm text-muted">{g.tagline}</p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted">{n} {n === 1 ? "ronda registada" : "rondas registadas"}</span>
                    <span className="btn btn-primary btn-sm">Entrar</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
