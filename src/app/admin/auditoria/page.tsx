import { listAudit } from "@/lib/accounts";
import { requireAdmin } from "@/lib/session";
import { fmtDate } from "@/lib/format";

export default async function AuditPage() {
  await requireAdmin();
  const rows = listAudit(200);
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="page-enter space-y-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Auditoria</h1>
        <p className="text-sm text-muted">Registo das operações administrativas (últimas 200).</p>
        <section className="card p-4 sm:p-5">
          {rows.length === 0 ? (
            <p className="text-sm text-muted">Sem registos.</p>
          ) : (
            <table className="rtable w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="pb-3 font-medium">Quando</th>
                  <th className="pb-3 font-medium">Ação</th>
                  <th className="pb-3 font-medium">Por</th>
                  <th className="pb-3 font-medium">Alvo</th>
                  <th className="pb-3 font-medium">Detalhe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Quando" className="py-2.5 pr-3 text-muted whitespace-nowrap">{fmtDate(r.created_at)}</td>
                    <td data-label="Ação" className="py-2.5 pr-3 font-medium">{r.action}</td>
                    <td data-label="Por" className="py-2.5 pr-3 break-all">{r.actor_email ?? "—"}</td>
                    <td data-label="Alvo" className="py-2.5 pr-3 break-all">{r.target_email ?? "—"}</td>
                    <td data-label="Detalhe" className="py-2.5 text-muted">{r.details ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
