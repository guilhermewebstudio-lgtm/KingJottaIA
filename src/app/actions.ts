"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  authenticate,
  createFirstAdmin,
  createResetToken,
  normalizePhone,
  registerUser,
  resetPassword,
  setDepositConfirmed,
  setUserStatus,
  logAudit,
  type Status,
} from "@/lib/accounts";
import { endSession, requireAdmin, startSession } from "@/lib/session";
import { sendMail } from "@/lib/mail";
import { addResults, clearResults, undoLastResult } from "@/lib/results";
import { isGameSlug } from "@/lib/games";

export type FormState = { error?: string; message?: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

// ---------- Autenticação ----------

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const res = await registerUser({
    email: str(form, "email"),
    countryCode: str(form, "countryCode"),
    phone: str(form, "phone"),
    password: str(form, "password"),
    confirm: str(form, "confirm"),
    ageConfirmed: form.get("age") === "on",
  });
  if (!res.ok) return { error: res.error };
  await startSession(res.data.id);
  redirect("/acesso");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const mode = str(form, "mode");
  let identifier = str(form, "email");
  if (mode === "phone") {
    const phone = normalizePhone(str(form, "countryCode"), str(form, "phone"));
    if (!phone) return { error: "Credenciais inválidas." };
    identifier = phone;
  }
  const res = await authenticate(identifier, str(form, "password"));
  if (!res.ok) return { error: res.error };
  await startSession(res.data.id);
  redirect(res.data.status === "ativo" ? "/dashboard" : "/acesso");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function forgotAction(_: FormState, form: FormData): Promise<FormState> {
  const t = createResetToken(str(form, "email"));
  if (t) {
    const base = process.env.APP_URL || "http://localhost:3000";
    const link = `${base}/redefinir?token=${encodeURIComponent(t.token)}`;
    try {
      await sendMail(
        str(form, "email").trim(),
        "KingJA — recuperar password",
        `Recebemos um pedido para redefinir a tua password.\n\nLink (válido 30 minutos):\n${link}\n\nSe não foste tu, ignora este email.`,
      );
    } catch (e) {
      console.error("Falha a enviar email de recuperação", e);
    }
  }
  // Resposta igual quer o email exista ou não.
  return { message: "Se o email existir, enviámos um link de recuperação." };
}

export async function resetAction(_: FormState, form: FormData): Promise<FormState> {
  const res = await resetPassword(str(form, "token"), str(form, "password"), str(form, "confirm"));
  if (!res.ok) return { error: res.error };
  redirect("/login?reset=1");
}

export async function setupAction(_: FormState, form: FormData): Promise<FormState> {
  const res = await createFirstAdmin(
    str(form, "setupToken"),
    str(form, "email"),
    str(form, "countryCode"),
    str(form, "phone"),
    str(form, "password"),
    str(form, "confirm"),
  );
  if (!res.ok) return { error: res.error };
  redirect("/login?admin=1");
}

// ---------- Admin: utilizadores ----------

export async function setStatusAction(form: FormData) {
  const admin = await requireAdmin();
  const status = str(form, "status") as Status;
  if (!["ativo", "bloqueado", "pendente"].includes(status)) return;
  setUserStatus(admin, Number(str(form, "userId")), status);
  revalidatePath("/admin", "layout");
}

export async function setDepositAction(form: FormData) {
  const admin = await requireAdmin();
  setDepositConfirmed(admin, Number(str(form, "userId")), str(form, "confirmed") === "1");
  revalidatePath("/admin", "layout");
}

// ---------- Admin: catalogador ----------

export async function addResultsAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const game = str(form, "game");
  if (!isGameSlug(game)) return { error: "Jogo inválido." };
  const res = addResults(admin, game, str(form, "values"));
  if (!res.ok) return { error: res.error };
  revalidatePath(`/jogos/${game}`);
  revalidatePath("/admin/resultados");
  return { message: `${res.data.added} resultado(s) guardado(s).` };
}

export async function undoResultAction(form: FormData) {
  const admin = await requireAdmin();
  const game = str(form, "game");
  if (!isGameSlug(game)) return;
  undoLastResult(admin, game);
  revalidatePath(`/jogos/${game}`);
  revalidatePath("/admin/resultados");
}

export async function clearResultsAction(form: FormData) {
  const admin = await requireAdmin();
  const game = str(form, "game");
  if (!isGameSlug(game) || str(form, "confirm") !== "APAGAR") return;
  clearResults(admin, game);
  logAudit(admin.id, "resultados.limpos.confirmado", null, game);
  revalidatePath(`/jogos/${game}`);
  revalidatePath("/admin/resultados");
}
