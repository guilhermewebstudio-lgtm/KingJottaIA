import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','ativo','bloqueado')),
  deposit_confirmed INTEGER NOT NULL DEFAULT 0,
  deposit_confirmed_at TEXT,
  deposit_confirmed_by INTEGER REFERENCES users(id),
  status_changed_at TEXT,
  status_changed_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  target_user_id INTEGER REFERENCES users(id),
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);

CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game TEXT NOT NULL,
  value TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_results_game ON results(game, id);

CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);
`;

/** Migrações simples para bases de dados já existentes. */
function migrate(db: DatabaseSync) {
  const cols = db.prepare("PRAGMA table_info(results)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "ext_id")) db.exec("ALTER TABLE results ADD COLUMN ext_id TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_results_ext ON results(ext_id) WHERE ext_id IS NOT NULL");
}

type G = typeof globalThis & { __kingjaDb?: DatabaseSync };

function open(): DatabaseSync {
  const file = process.env.DATABASE_PATH || "./data/kingja.db";
  if (file !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(/* turbopackIgnore: true */ file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

export function getDb(): DatabaseSync {
  const g = globalThis as G;
  if (!g.__kingjaDb) g.__kingjaDb = open();
  return g.__kingjaDb;
}

/** Só para testes: fecha e esquece a ligação atual. */
export function resetDbForTests() {
  const g = globalThis as G;
  g.__kingjaDb?.close();
  g.__kingjaDb = undefined;
}

export const nowIso = () => new Date().toISOString();
