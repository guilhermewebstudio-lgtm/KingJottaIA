import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, destroySession, getUserBySession, type User } from "./accounts";

const COOKIE = "kingja_session";

export async function startSession(userId: number) {
  const { token, expires } = createSession(userId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const jar = await cookies();
  destroySession(jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
}

/** Utilizador da sessão atual, com o estado lido da BD neste pedido. */
export async function currentUser(): Promise<User | null> {
  return getUserBySession((await cookies()).get(COOKIE)?.value);
}

/** Exige sessão (qualquer estado). */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

/** Exige conta ATIVA. Pendentes e bloqueados são encaminhados para /acesso. */
export async function requireActive(): Promise<User> {
  const user = await requireUser();
  if (user.status !== "ativo") redirect("/acesso");
  return user;
}

/** Exige administrador ativo. Qualquer outro utilizador recebe 404-like redirect. */
export async function requireAdmin(): Promise<User> {
  const user = await requireActive();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
