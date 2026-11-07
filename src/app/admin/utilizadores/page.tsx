import { emailOf, listUsers, type Status } from "@/lib/accounts";
import { requireAdmin } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { setDepositAction, setStatusAction } from "@/app/actions";

const STATUSES = ["todos", "pendente", "ativo", "bloqueado"] as const;

function StatusBtn({ userId, status, label, cls }: { userId: number; status: Status; label: string; cls: string }) {
  return (
    <form action={setStatusAction}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className={`btn btn-sm ${cls}`}>{label}</button>
    </form>
  );
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as Status | "todos") : "todos";
  const users = listUsers({ q: sp.q, status });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="page-enter space-y-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Utilizadores</h1>

        <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto]" role="search">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Pesquisar por email ou telefone" className="field" />
          <select name="status" defaultValue={status} className="field sm:w-44" aria-label="Filtrar por estado">
            {STATUSES.map((s) => <option key={s} value={s}>{s === "todos" ? "Todos os estados" : s}</option>)}
          </select>
          <button className="btn btn-primary">Filtrar</button>
        </form>

        <section className="card p-4 sm:p-5">
          {users.length === 0 ? (
            <p className="text-sm text-muted">Nenhum utilizador encontrado.</p>
          ) : (
            <table className="rtable w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="pb-3 font-medium">Conta</th>
                  <th className="pb-3 font-medium">Estado</th>
                  <th className="pb-3 font-medium">Depósito</th>
                  <th className="pb-3 font-medium">Registo</th>
                  <th className="pb-3 font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => {
                  const by = emailOf(u.status_changed_by);
                  const depBy = emailOf(u.deposit_confirmed_by);
                  const isAdmin = u.role === "admin";
                  return (
                    <tr key={u.id}>
                      <td data-label="Conta" className="py-3 pr-3 align-top">
                        <div className="min-w-0 text-right sm:text-left">
                          <div className="font-medium break-all">{u.email}</div>
                          <div className="text-xs text-muted">{u.phone}</div>
                          {isAdmin && <span className="badge badge-ativo mt-1">Administrador</span>}
                        </div>
                      </td>
                      <td data-label="Estado" className="py-3 pr-3 align-top">
                        <div className="text-right sm:text-left">
                          <span className={`badge badge-${u.status}`}>{u.status}</span>
                          {by && <div className="mt-1 text-xs text-muted">por {by}<br />{fmtDate(u.status_changed_at)}</div>}
                        </div>
                      </td>
                      <td data-label="Depósito" className="py-3 pr-3 align-top">
                        {u.deposit_confirmed ? (
                          <div className="text-right text-ok sm:text-left">Confirmado
                            <div className="text-xs text-muted">{depBy ? `por ${depBy}` : ""} {fmtDate(u.deposit_confirmed_at)}</div>
                          </div>
                        ) : (
                          <span className="text-muted">Não confirmado</span>
                        )}
                      </td>
                      <td data-label="Registo" className="py-3 pr-3 align-top text-muted">{fmtDate(u.created_at)}</td>
                      <td data-label="Ações" className="py-3 align-top">
                        {isAdmin || u.id === me.id ? (
                          <span className="text-xs text-muted">—</span>
                        ) : (
                          <div className="flex flex-wrap justify-end gap-2 sm:justify-start">
                            {u.status !== "ativo" && <StatusBtn userId={u.id} status="ativo" label={u.status === "bloqueado" ? "Desbloquear" : "Aprovar"} cls="btn-ok" />}
                            {u.status !== "bloqueado" && <StatusBtn userId={u.id} status="bloqueado" label="Bloquear" cls="btn-danger" />}
                            <form action={setDepositAction}>
                              <input type="hidden" name="userId" value={u.id} />
                              <input type="hidden" name="confirmed" value={u.deposit_confirmed ? "0" : "1"} />
                              <button type="submit" className="btn btn-ghost btn-sm">
                                {u.deposit_confirmed ? "Retirar depósito" : "Confirmar depósito"}
                              </button>
                            </form>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
