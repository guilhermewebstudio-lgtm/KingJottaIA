// Catalogador interno: guarda resultados introduzidos manualmente (ou, no futuro, por uma API).
import { getDb } from "./db";
import { logAudit, type Result, type User } from "./accounts";
import { parseResults, type GameSlug } from "./games";

export type ResultRow = { id: number; value: string; source: string; created_at: string };

const canWrite = (u: User) => u.role === "admin" && u.status === "ativo";

/**
 * Ponto de entrada único para novos resultados. Uma futura integração com uma API
 * de resultados reais chama esta função com source = "api:<nome>", sem mexer no resto.
 */
export function addResults(
  actor: User,
  game: GameSlug,
  input: string,
  source = "manual",
): Result<{ added: number }> {
  if (!canWrite(actor)) return { ok: false, error: "Sem permissões." };
  const { values, errors } = parseResults(game, input);
  if (errors.length) return { ok: false, error: errors.slice(0, 3).join(" ") };
  if (values.length === 0) return { ok: false, error: "Introduz pelo menos um resultado." };

  const db = getDb();
  const stmt = db.prepare("INSERT INTO results (game, value, source, created_by) VALUES (?, ?, ?, ?)");
  db.exec("BEGIN");
  try {
    for (const v of values) stmt.run(game, v, source, actor.id);
    db.exec("COMMIT");
  } catch {
    db.exec("ROLLBACK");
    return { ok: false, error: "Erro ao guardar os resultados." };
  }
  logAudit(actor.id, "resultados.adicionados", null, `${game}: ${values.length} resultado(s)`);
  return { ok: true, data: { added: values.length } };
}

/**
 * Resultado vindo de uma fonte automática (sem utilizador). Se já existir um resultado
 * com o mesmo extId, ignora (a fonte pode repetir mensagens). Devolve true se guardou.
 */
export function addApiResult(game: GameSlug, value: string, extId: string | null, source = "api:betmind"): boolean {
  const r = getDb()
    .prepare("INSERT OR IGNORE INTO results (game, value, source, created_by, ext_id) VALUES (?, ?, ?, NULL, ?)")
    .run(game, value, source, extId);
  return Number(r.changes) > 0;
}

export function undoLastResult(actor: User, game: GameSlug): Result {
  if (!canWrite(actor)) return { ok: false, error: "Sem permissões." };
  const db = getDb();
  const last = db.prepare("SELECT id FROM results WHERE game = ? ORDER BY id DESC LIMIT 1").get(game) as
    | { id: number }
    | undefined;
  if (!last) return { ok: false, error: "Não há resultados para remover." };
  db.prepare("DELETE FROM results WHERE id = ?").run(last.id);
  logAudit(actor.id, "resultados.removido", null, `${game}: último resultado removido`);
  return { ok: true, data: undefined };
}

export function clearResults(actor: User, game: GameSlug): Result {
  if (!canWrite(actor)) return { ok: false, error: "Sem permissões." };
  getDb().prepare("DELETE FROM results WHERE game = ?").run(game);
  logAudit(actor.id, "resultados.limpos", null, `${game}: histórico apagado`);
  return { ok: true, data: undefined };
}

/** Valores por ordem cronológica (mais antigo → mais recente). */
export function getValues(game: GameSlug): string[] {
  return (
    getDb().prepare("SELECT value FROM results WHERE game = ? ORDER BY id ASC").all(game) as { value: string }[]
  ).map((r) => r.value);
}

/** Últimos N resultados, mais recente primeiro. */
export function getRecent(game: GameSlug, limit = 60): ResultRow[] {
  return getDb()
    .prepare("SELECT id, value, source, created_at FROM results WHERE game = ? ORDER BY id DESC LIMIT ?")
    .all(game, limit) as ResultRow[];
}
