import { beforeEach, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = ":memory:";

import { resetDbForTests, getDb } from "@/lib/db";
import {
  adminExists,
  authenticate,
  createFirstAdmin,
  createResetToken,
  createSession,
  getUser,
  getUserBySession,
  listAudit,
  normalizePhone,
  registerUser,
  resetPassword,
  setDepositConfirmed,
  setUserStatus,
  userCounts,
  type User,
} from "@/lib/accounts";
import { addResults, getValues } from "@/lib/results";

const base = {
  email: "ana@example.com",
  countryCode: "+351",
  phone: "912 345 678",
  password: "Segredo123",
  confirm: "Segredo123",
  ageConfirmed: true,
};

async function makeUser(over: Partial<typeof base> = {}) {
  const r = await registerUser({ ...base, ...over });
  if (!r.ok) throw new Error(r.error);
  return getUser(r.data.id)!;
}

async function makeAdmin(): Promise<User> {
  process.env.SETUP_TOKEN = "token-de-setup-1234567890";
  const r = await createFirstAdmin("token-de-setup-1234567890", "admin@example.com", "+351", "900000000", "AdminPass1", "AdminPass1");
  if (!r.ok) throw new Error(r.error);
  return getUser(r.data.id)!;
}

beforeEach(() => {
  resetDbForTests();
});

describe("registo", () => {
  it("cria conta pendente e guarda hash (nunca a password)", async () => {
    const u = await makeUser();
    expect(u.status).toBe("pendente");
    expect(u.role).toBe("user");
    expect(u.phone).toBe("+351912345678");
    const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(u.id) as { password_hash: string };
    expect(row.password_hash).not.toContain("Segredo123");
    expect(row.password_hash.startsWith("$2")).toBe(true);
  });

  it("impede email e telefone duplicados", async () => {
    await makeUser();
    const sameEmail = await registerUser({ ...base, phone: "933 333 333" });
    const samePhone = await registerUser({ ...base, email: "outra@example.com" });
    expect(sameEmail.ok).toBe(false);
    expect(samePhone.ok).toBe(false);
    const emailCase = await registerUser({ ...base, email: "ANA@EXAMPLE.COM", phone: "955 555 555" });
    expect(emailCase.ok).toBe(false);
  });

  it("valida password, confirmação, email, telefone e idade", async () => {
    expect((await registerUser({ ...base, password: "curta1", confirm: "curta1" })).ok).toBe(false);
    expect((await registerUser({ ...base, password: "semnumeros", confirm: "semnumeros" })).ok).toBe(false);
    expect((await registerUser({ ...base, confirm: "Diferente123" })).ok).toBe(false);
    expect((await registerUser({ ...base, email: "nao-e-email" })).ok).toBe(false);
    expect((await registerUser({ ...base, phone: "12" })).ok).toBe(false);
    expect((await registerUser({ ...base, ageConfirmed: false })).ok).toBe(false);
    expect(userCounts().total).toBe(0);
  });

  it("normaliza telefones com indicativo", () => {
    expect(normalizePhone("+351", "912 345 678")).toBe("+351912345678");
    expect(normalizePhone("351", "0912345678")).toBe("+351912345678");
    expect(normalizePhone("+351", "abc")).toBeNull();
  });
});

describe("login", () => {
  it("entra com email + password", async () => {
    await makeUser();
    expect((await authenticate("ana@example.com", "Segredo123")).ok).toBe(true);
    expect((await authenticate("ANA@example.com", "Segredo123")).ok).toBe(true);
  });

  it("entra com telefone + password", async () => {
    await makeUser();
    expect((await authenticate("+351912345678", "Segredo123")).ok).toBe(true);
    expect((await authenticate("+351 912 345 678", "Segredo123")).ok).toBe(true);
  });

  it("recusa password errada com mensagem genérica", async () => {
    await makeUser();
    const a = await authenticate("ana@example.com", "errada123");
    const b = await authenticate("nao-existe@example.com", "errada123");
    expect(a).toEqual(b);
  });

  it("bloqueia temporariamente após 5 falhas", async () => {
    await makeUser();
    for (let i = 0; i < 5; i++) await authenticate("ana@example.com", "errada123");
    const r = await authenticate("ana@example.com", "Segredo123");
    expect(r.ok).toBe(false);
  });
});

describe("estados da conta e sessões", () => {
  it("pendente não tem acesso; admin aprova e passa a ativo", async () => {
    const admin = await makeAdmin();
    const u = await makeUser();
    const { token } = createSession(u.id);
    expect(getUserBySession(token)?.status).toBe("pendente");

    expect(setUserStatus(admin, u.id, "ativo").ok).toBe(true);
    expect(getUserBySession(token)?.status).toBe("ativo");
  });

  it("bloquear corta o acesso imediatamente, mesmo com sessão iniciada", async () => {
    const admin = await makeAdmin();
    const u = await makeUser();
    setUserStatus(admin, u.id, "ativo");
    const { token } = createSession(u.id);
    expect(getUserBySession(token)?.status).toBe("ativo");

    setUserStatus(admin, u.id, "bloqueado");
    expect(getUserBySession(token)).toBeNull(); // sessão destruída
    expect(getUser(u.id)?.status).toBe("bloqueado");

    // desbloquear exige novo login
    setUserStatus(admin, u.id, "ativo");
    expect(getUserBySession(token)).toBeNull();
    const again = createSession(u.id);
    expect(getUserBySession(again.token)?.status).toBe("ativo");
  });

  it("utilizador normal não consegue alterar estados nem confirmar depósitos", async () => {
    await makeAdmin();
    const a = await makeUser();
    const b = await makeUser({ email: "bruno@example.com", phone: "966 666 666" });
    expect(setUserStatus(a, b.id, "ativo").ok).toBe(false);
    expect(setDepositConfirmed(a, b.id, true).ok).toBe(false);
    expect(getUser(b.id)?.status).toBe("pendente");
  });

  it("admin bloqueado perde permissões", async () => {
    const admin = await makeAdmin();
    const u = await makeUser();
    const blockedAdmin = { ...admin, status: "bloqueado" as const };
    expect(setUserStatus(blockedAdmin, u.id, "ativo").ok).toBe(false);
  });

  it("regista quem autorizou/bloqueou e o depósito na auditoria", async () => {
    const admin = await makeAdmin();
    const u = await makeUser();
    setUserStatus(admin, u.id, "ativo");
    setDepositConfirmed(admin, u.id, true);
    setUserStatus(admin, u.id, "bloqueado");
    const actions = listAudit().map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["utilizador.ativado", "deposito.confirmado", "utilizador.bloqueado"]));
    const after = getUser(u.id)!;
    expect(after.status_changed_by).toBe(admin.id);
    expect(after.deposit_confirmed).toBe(1);
    expect(after.deposit_confirmed_by).toBe(admin.id);
  });

  it("sessões expiradas são recusadas", async () => {
    const u = await makeUser();
    const { token } = createSession(u.id);
    getDb().prepare("UPDATE sessions SET expires_at = ?").run(new Date(Date.now() - 1000).toISOString());
    expect(getUserBySession(token)).toBeNull();
  });
});

describe("recuperação de password", () => {
  it("token é de uso único e termina sessões antigas", async () => {
    const u = await makeUser();
    const { token: sess } = createSession(u.id);
    const t = createResetToken("ana@example.com")!;
    expect((await resetPassword(t.token, "NovaPass999", "NovaPass999")).ok).toBe(true);
    expect(getUserBySession(sess)).toBeNull();
    expect((await authenticate("ana@example.com", "NovaPass999")).ok).toBe(true);
    expect((await authenticate("ana@example.com", "Segredo123")).ok).toBe(false);
    expect((await resetPassword(t.token, "Outra12345", "Outra12345")).ok).toBe(false);
  });

  it("email desconhecido não gera token", () => {
    expect(createResetToken("ninguem@example.com")).toBeNull();
  });

  it("token expirado é recusado", async () => {
    await makeUser();
    const t = createResetToken("ana@example.com")!;
    getDb().prepare("UPDATE reset_tokens SET expires_at = ?").run(new Date(Date.now() - 1000).toISOString());
    expect((await resetPassword(t.token, "NovaPass999", "NovaPass999")).ok).toBe(false);
  });
});

describe("primeiro administrador", () => {
  it("exige o SETUP_TOKEN certo e só funciona uma vez", async () => {
    process.env.SETUP_TOKEN = "token-de-setup-1234567890";
    const bad = await createFirstAdmin("errado-errado-errado", "a@example.com", "+351", "911111111", "AdminPass1", "AdminPass1");
    expect(bad.ok).toBe(false);
    expect(adminExists()).toBe(false);

    const ok = await createFirstAdmin("token-de-setup-1234567890", "a@example.com", "+351", "911111111", "AdminPass1", "AdminPass1");
    expect(ok.ok).toBe(true);
    expect(adminExists()).toBe(true);

    const second = await createFirstAdmin("token-de-setup-1234567890", "b@example.com", "+351", "922222222", "AdminPass1", "AdminPass1");
    expect(second.ok).toBe(false);
  });

  it("sem SETUP_TOKEN configurado não cria administrador", async () => {
    delete process.env.SETUP_TOKEN;
    const r = await createFirstAdmin("", "a@example.com", "+351", "911111111", "AdminPass1", "AdminPass1");
    expect(r.ok).toBe(false);
  });
});

describe("catalogador (resultados)", () => {
  it("só administradores ativos guardam resultados; ficam persistidos por ordem", async () => {
    const admin = await makeAdmin();
    const u = await makeUser();
    setUserStatus(admin, u.id, "ativo");
    const user = getUser(u.id)!;

    expect(addResults(user, "bac-bo", "Player, Banker").ok).toBe(false);
    expect(getValues("bac-bo")).toEqual([]);

    expect(addResults(admin, "bac-bo", "Player → Banker → Player → Tie").ok).toBe(true);
    expect(getValues("bac-bo")).toEqual(["player", "banker", "player", "tie"]);

    // entrada inválida não grava nada
    expect(addResults(admin, "football-studio", "azul, banker").ok).toBe(false);
    expect(getValues("football-studio")).toEqual([]);

    expect(addResults(admin, "immersive-roulette", "12 → 24 → 8 → 19").ok).toBe(true);
    expect(getValues("immersive-roulette")).toEqual(["12", "24", "8", "19"]);
  });
});
