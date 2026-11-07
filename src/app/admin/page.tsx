import Link from "next/link";
import { recentUsers, userCounts } from "@/lib/accounts";
import { requireAdmin } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { getBetmindStatus } from "@/lib/betmind";

export default async function AdminHome() {
  await requireAdmin();
  const c = userCounts();
  const recent = recentUsers(6);
  const bm = getBetmindStatus();
  const ago = (t: number | null) => (t ? `há ${Math.max(0, Math.round((Date.now() - t) / 1000))} s` : "—");
  const tiles = [
    ["Registados", c.total, "text-text", "todos"],
    ["Ativos", c.ativo, "text-ok", "ativo"],
    ["Pendentes", c.pendente, "text-warn", "pendente"],
    ["Bloqueados", c.bloqueado, "text-bad", "bloqueado"],
  ] as const;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="page-enter space-y-6">
        <h1 className="text-2xl font-extrabold tracking-tight">Resumo</h1>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {tiles.map(([label, n, tone, status]) => (
            <Link key={label} href={`/admin/utilizadores?status=${status}`} className="card card-glow tilt p-5">
              <div className={`text-3xl font-extrabold tabular-nums ${tone}`}>{n}</div>
              <div className="mt-1 text-xs uppercase tracking-wide text-muted">{label}</div>
            </Link>
          ))}
        </div>

        <section className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Resultados automáticos (BetMind)</h2>
            <span className={`badge ${bm.state === "ligado" ? "badge-ativo" : bm.state === "desligado" ? "badge-pendente" : "badge-bloqueado"}`}>{bm.state}</span>
          </div>
          {!bm.enabled ? (
            <p className="mt-3 text-sm text-muted">Desligado. Define BETMIND_WS_URL para os resultados entrarem sozinhos; entretanto o catalogador manual continua a funcionar.</p>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted">
                Recebidas {bm.received} · guardadas {bm.saved} · ignoradas {bm.ignored} · última mensagem {ago(bm.lastMessageAt)} · último resultado {ago(bm.lastRoundAt)}
              </p>
              {bm.lastError && <p className="mt-2 text-sm text-bad">{bm.lastError}</p>}
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-orange2">Últimas mensagens recebidas</summary>
                <ul className="mt-2 space-y-1.5 font-mono text-xs text-muted">
                  {bm.recent.length === 0 && <li>Ainda não chegou nada.</li>}
                  {[...bm.recent].reverse().slice(0, 10).map((m, i) => (
                    <li key={i} className="break-all"><span className={m.mapped ? "text-ok" : ""}>{m.mapped ?? "ignorada"}</span> · {m.raw}</li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Registos recentes</h2>
            <Link href="/admin/utilizadores" className="text-sm text-orange2 hover:underline">Ver todos</Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Ainda não há registos.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {recent.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{u.email}</div>
                    <div className="text-xs text-muted">{fmtDate(u.created_at)}</div>
                  </div>
                  <span className={`badge badge-${u.status}`}>{u.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
