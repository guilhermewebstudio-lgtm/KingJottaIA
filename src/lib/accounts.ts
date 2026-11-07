// Lógica de contas, independente do Next.js (testável).
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb, nowIso } from "./db";

export type Status = "pendente" | "ativo" | "bloqueado";
export type Role = "user" | "admin";

export type User = {
  id: number;
  email: string;
  phone: string;
  role: Role;
  status: Status;
  deposit_confirmed: number;
  deposit_confirmed_at: string | null;
  deposit_confirmed_by: number | null;
  status_changed_at: string | null;
  status_changed_by: number | null;
  created_at: string;
};

const USER_COLS =
  "id, email, phone, role, status, deposit_confirmed, deposit_confirmed_at, deposit_confirmed_by, status_changed_at, status_changed_by, created_at";

// ---------- Validação ----------

export const passwordSchema = z
  .string()
  .min(8, "A password tem de ter pelo menos 8 caracteres.")
  .max(128, "A password é demasiado longa.")
  .regex(/[A-Za-z]/, "A password tem de incluir pelo menos uma letra.")
  .regex(/\d/, "A password tem de incluir pelo menos um número.");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Email inválido."));

/** Junta indicativo + número nacional e devolve "+351912345678" ou null. */
export function normalizePhone(countryCode: string, national: string): string | null {
  const cc = countryCode.replace(/\D/g, "");
  const nat = national.replace(/[\s().-]/g, "").replace(/^0+/, "");
  if (!/^\d{1,3}$/.test(cc) || !/^\d+$/.test(nat)) return null;
  const total = cc.length + nat.length;
  if (total < 8 || total > 15) return null;
  return `+${cc}${nat}`;
}

/** Aceita um telefone já completo ("+351 912 345 678") para o login. */
export function normalizeFullPhone(input: string): string | null {
  const cleaned = input.replace(/[\s().-]/g, "");
  if (!/^\+\d{8,15}$/.test(cleaned)) return null;
  return cleaned;
}

// ---------- Registo ----------

export type RegisterInput = {
  email: string;
  countryCode: string;
  phone: string;
  password: string;
  confirm: string;
  ageConfirmed: boolean;
};

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export async function registerUser(input: RegisterInput): Promise<Result<{ id: number }>> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return { ok: false, error: email.error.issues[0].message };

  const phone = normalizePhone(input.countryCode, input.phone);
  if (!phone) return { ok: false, error: "Número de telefone inválido." };

  const pw = passwordSchema.safeParse(input.password);
  if (!pw.success) return { ok: false, error: pw.error.issues[0].message };
  if (input.password !== input.confirm) return { ok: false, error: "As passwords não coincidem." };
  if (!input.ageConfirmed) return { ok: false, error: "Tens de confirmar que tens 18 anos ou mais." };

  const db = getDb();
  const dup = db
    .prepare("SELECT email, phone FROM users WHERE email = ? OR phone = ?")
    .get(email.data, phone) as { email: string; phone: string } | undefined;
  if (dup) {
    // Mensagem genérica para não revelar que dado já existe.
    return { ok: false, error: "Não foi possível criar a conta com estes dados." };
  }

  const hash = await bcrypt.hash(input.password, 12);
  try {
    const r = db
      .prepare("INSERT INTO users (email, phone, password_hash) VALUES (?, ?, ?)")
      .run(email.data, phone, hash);
    return { ok: true, data: { id: Number(r.lastInsertRowid) } };
  } catch {
    return { ok: false, error: "Não foi possível criar a conta com estes dados." };
  }
}

// ---------- Login ----------

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
// Hash falso para igualar o tempo de resposta quando o utilizador não existe.
const DUMMY_HASH = bcrypt.hashSync("kingja-dummy-password", 12);

function attemptKey(identifier: string) {
  return crypto.createHash("sha256").update(identifier.toLowerCase()).digest("hex");
}

function isLocked(key: string): boolean {
  const row = getDb().prepare("SELECT locked_until FROM login_attempts WHERE key = ?").get(key) as
    | { locked_until: string | null }
    | undefined;
  return !!row?.locked_until && row.locked_until > nowIso();
}

function registerFailure(key: string) {
  const db = getDb();
  const row = db.prepare("SELECT failures FROM login_attempts WHERE key = ?").get(key) as
    | { failures: number }
    | undefined;
  const failures = (row?.failures ?? 0) + 1;
  const lockedUntil =
    failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
  db.prepare(
    "INSERT INTO login_attempts (key, failures, locked_until) VALUES (?, ?, ?) " +
      "ON CONFLICT(key) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until",
  ).run(key, lockedUntil ? 0 : failures, lockedUntil);
}

function clearFailures(key: string) {
  getDb().prepare("DELETE FROM login_attempts WHERE key = ?").run(key);
}

/**
 * Autentica com email OU telefone (completo, com indicativo) + password.
 * Utilizadores pendentes e bloqueados conseguem autenticar-se (para verem o estado),
 * mas o acesso às ferramentas é sempre decidido no servidor pelo estado da conta.
 */
export async function authenticate(identifier: string, password: string): Promise<Result<User>> {
  const generic = { ok: false, error: "Credenciais inválidas." } as const;
  const id = identifier.trim();
  if (!id || !password) return generic;

  const key = attemptKey(id);
  if (isLocked(key)) {
    return { ok: false, error: "Demasiadas tentativas. Tenta novamente dentro de alguns minutos." };
  }

  const db = getDb();
  let row: (User & { password_hash: string }) | undefined;
  if (id.includes("@")) {
    row = db.prepare(`SELECT ${USER_COLS}, password_hash FROM users WHERE email = ?`).get(id) as typeof row;
  } else {
    const phone = normalizeFullPhone(id);
    if (phone) row = db.prepare(`SELECT ${USER_COLS}, password_hash FROM users WHERE phone = ?`).get(phone) as typeof row;
  }

  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) {
    registerFailure(key);
    return generic;
  }
  clearFailures(key);
  const { password_hash: _ignored, ...user } = row;
  void _ignored;
  return { ok: true, data: user };
}

// ---------- Sessões ----------

const SESSION_DAYS = 7;
const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function createSession(userId: number): { token: string; expires: Date } {
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  getDb()
    .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
    .run(sha(token), userId, expires.toISOString());
  return { token, expires };
}

/** Devolve sempre o estado ATUAL da conta (lido da BD a cada pedido). */
export function getUserBySession(token: string | undefined): User | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT ${USER_COLS.split(", ").map((c) => `u.${c}`).join(", ")}, s.expires_at AS s_expires
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    )
    .get(sha(token)) as (User & { s_expires: string }) | undefined;
  if (!row) return null;
  if (row.s_expires <= nowIso()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(sha(token));
    return null;
  }
  const { s_expires: _e, ...user } = row;
  void _e;
  return user;
}

export function destroySession(token: string | undefined) {
  if (token) getDb().prepare("DELETE FROM sessions WHERE id = ?").run(sha(token));
}

export function destroyAllSessions(userId: number) {
  getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

// ---------- Recuperação de password ----------

const RESET_MINUTES = 30;

/** Devolve o token em claro (para o email) ou null se o email não existir. Nunca revelar isto ao utilizador. */
export function createResetToken(email: string): { token: string; userId: number } | null {
  const e = emailSchema.safeParse(email);
  if (!e.success) return null;
  const db = getDb();
  const user = db.prepare("SELECT id FROM users WHERE email = ?").get(e.data) as { id: number } | undefined;
  if (!user) return null;
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM reset_tokens WHERE user_id = ?").run(user.id);
  db.prepare("INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    sha(token),
    user.id,
    new Date(Date.now() + RESET_MINUTES * 60_000).toISOString(),
  );
  return { token, userId: user.id };
}

export async function resetPassword(token: string, password: string, confirm: string): Promise<Result> {
  const pw = passwordSchema.safeParse(password);
  if (!pw.success) return { ok: false, error: pw.error.issues[0].message };
  if (password !== confirm) return { ok: false, error: "As passwords não coincidem." };

  const db = getDb();
  const row = db
    .prepare("SELECT user_id, expires_at, used_at FROM reset_tokens WHERE token_hash = ?")
    .get(sha(token)) as { user_id: number; expires_at: string; used_at: string | null } | undefined;
  if (!row || row.used_at || row.expires_at <= nowIso()) {
    return { ok: false, error: "Link inválido ou expirado. Pede um novo." };
  }
  const hash = await bcrypt.hash(password, 12);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, row.user_id);
  db.prepare("UPDATE reset_tokens SET used_at = ? WHERE token_hash = ?").run(nowIso(), sha(token));
  destroyAllSessions(row.user_id); // termina todas as sessões antigas
  return { ok: true, data: undefined };
}

// ---------- Primeiro administrador ----------

export function adminExists(): boolean {
  return !!getDb().prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get();
}

export async function createFirstAdmin(
  setupToken: string,
  email: string,
  countryCode: string,
  phone: string,
  password: string,
  confirm: string,
): Promise<Result<{ id: number }>> {
  const expected = process.env.SETUP_TOKEN;
  if (!expected || expected.length < 16) {
    return { ok: false, error: "SETUP_TOKEN não está configurado (mínimo 16 caracteres)." };
  }
  if (adminExists()) return { ok: false, error: "Já existe um administrador." };

  const a = Buffer.from(setupToken);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: "Token de configuração inválido." };
  }

  const reg = await registerUser({ email, countryCode, phone, password, confirm, ageConfirmed: true });
  if (!reg.ok) return reg;

  const db = getDb();
  db.prepare("UPDATE users SET role = 'admin', status = 'ativo', status_changed_at = ? WHERE id = ?").run(
    nowIso(),
    reg.data.id,
  );
  logAudit(reg.data.id, "admin.criado", reg.data.id, "Primeiro administrador criado via /setup");
  return reg;
}

// ---------- Auditoria ----------

export function logAudit(actorId: number | null, action: string, targetUserId: number | null, details?: string) {
  getDb()
    .prepare("INSERT INTO audit_log (actor_id, action, target_user_id, details) VALUES (?, ?, ?, ?)")
    .run(actorId, action, targetUserId, details ?? null);
}

// ---------- Gestão de utilizadores (admin) ----------

export type UserFilter = { q?: string; status?: Status | "todos" };

export function listUsers(filter: UserFilter = {}): User[] {
  const where: string[] = [];
  const params: string[] = [];
  const q = filter.q?.trim();
  if (q) {
    where.push("(email LIKE ? OR phone LIKE ?)");
    const like = `%${q.replace(/[%_]/g, "")}%`;
    params.push(like, like);
  }
  if (filter.status && filter.status !== "todos") {
    where.push("status = ?");
    params.push(filter.status);
  }
  const sql = `SELECT ${USER_COLS} FROM users ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT 500`;
  return getDb().prepare(sql).all(...params) as User[];
}

export function getUser(id: number): User | null {
  return (getDb().prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).get(id) as User | undefined) ?? null;
}

export function userCounts() {
  const rows = getDb().prepare("SELECT status, COUNT(*) AS n FROM users GROUP BY status").all() as {
    status: Status;
    n: number;
  }[];
  const by = (s: Status) => rows.find((r) => r.status === s)?.n ?? 0;
  const ativo = by("ativo");
  const pendente = by("pendente");
  const bloqueado = by("bloqueado");
  return { total: ativo + pendente + bloqueado, ativo, pendente, bloqueado };
}

export function recentUsers(limit = 6): User[] {
  return getDb().prepare(`SELECT ${USER_COLS} FROM users ORDER BY id DESC LIMIT ?`).all(limit) as User[];
}

const ACTION_BY_STATUS: Record<Status, string> = {
  ativo: "utilizador.ativado",
  bloqueado: "utilizador.bloqueado",
  pendente: "utilizador.pendente",
};

/**
 * Altera o estado de uma conta. Bloquear/pôr pendente termina todas as sessões
 * e, como o estado é lido da BD a cada pedido, o acesso cai de imediato.
 */
export function setUserStatus(actor: User, targetId: number, status: Status): Result {
  if (actor.role !== "admin" || actor.status !== "ativo") return { ok: false, error: "Sem permissões." };
  const target = getUser(targetId);
  if (!target) return { ok: false, error: "Utilizador não encontrado." };
  if (target.id === actor.id) return { ok: false, error: "Não podes alterar o estado da tua própria conta." };
  if (target.role === "admin") return { ok: false, error: "O estado de administradores não é alterado aqui." };
  if (target.status === status) return { ok: true, data: undefined };

  const db = getDb();
  db.prepare("UPDATE users SET status = ?, status_changed_at = ?, status_changed_by = ? WHERE id = ?").run(
    status,
    nowIso(),
    actor.id,
    target.id,
  );
  if (status !== "ativo") destroyAllSessions(target.id);
  logAudit(actor.id, ACTION_BY_STATUS[status], target.id, `${target.status} → ${status}`);
  return { ok: true, data: undefined };
}

export function setDepositConfirmed(actor: User, targetId: number, confirmed: boolean): Result {
  if (actor.role !== "admin" || actor.status !== "ativo") return { ok: false, error: "Sem permissões." };
  const target = getUser(targetId);
  if (!target) return { ok: false, error: "Utilizador não encontrado." };
  getDb()
    .prepare("UPDATE users SET deposit_confirmed = ?, deposit_confirmed_at = ?, deposit_confirmed_by = ? WHERE id = ?")
    .run(confirmed ? 1 : 0, confirmed ? nowIso() : null, confirmed ? actor.id : null, target.id);
  logAudit(actor.id, confirmed ? "deposito.confirmado" : "deposito.removido", target.id);
  return { ok: true, data: undefined };
}

export type AuditRow = {
  id: number;
  action: string;
  details: string | null;
  created_at: string;
  actor_email: string | null;
  target_email: string | null;
};

export function listAudit(limit = 200): AuditRow[] {
  return getDb()
    .prepare(
      `SELECT a.id, a.action, a.details, a.created_at, ua.email AS actor_email, ut.email AS target_email
       FROM audit_log a
       LEFT JOIN users ua ON ua.id = a.actor_id
       LEFT JOIN users ut ON ut.id = a.target_user_id
       ORDER BY a.id DESC LIMIT ?`,
    )
    .all(limit) as AuditRow[];
}

/** Nome do administrador que alterou o estado / confirmou depósito. */
export function emailOf(id: number | null): string | null {
  if (!id) return null;
  const r = getDb().prepare("SELECT email FROM users WHERE id = ?").get(id) as { email: string } | undefined;
  return r?.email ?? null;
}
