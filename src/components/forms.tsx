"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  forgotAction,
  loginAction,
  registerAction,
  resetAction,
  setupAction,
  type FormState,
} from "@/app/actions";
import { PhoneFields } from "./PhoneFields";
import { SubmitButton } from "./SubmitButton";

const initial: FormState = {};

function Feedback({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-[#ffc7cd]">
        {state.error}
      </p>
    );
  if (state.message)
    return (
      <p role="status" className="rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-[#c9ffe6]">
        {state.message}
      </p>
    );
  return null;
}

export function LoginForm() {
  const [state, action] = useActionState(loginAction, initial);
  const [mode, setMode] = useState<"email" | "phone">("email");

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-black/30 p-1" role="tablist" aria-label="Método de início de sessão">
        {(["email", "phone"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-10 rounded-lg text-sm font-semibold transition ${
              mode === m ? "bg-orange/15 text-orange2 shadow-[0_0_0_1px_rgba(255,122,26,0.4)_inset]" : "text-muted hover:text-silver"
            }`}
          >
            {m === "email" ? "Email" : "Telemóvel"}
          </button>
        ))}
      </div>

      {mode === "email" ? (
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" className="field" placeholder="o.teu@email.com" required />
        </div>
      ) : (
        <PhoneFields />
      )}

      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" required />
      </div>

      <Feedback state={state} />
      <SubmitButton>Entrar</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/recuperar" className="text-muted underline-offset-4 hover:text-orange2 hover:underline">
          Esqueci-me da password
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, initial);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" className="field" placeholder="o.teu@email.com" required />
      </div>
      <PhoneFields />
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" className="field" minLength={8} required />
        <p className="mt-1.5 text-xs text-muted">Mínimo 8 caracteres, com letras e números.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirmar password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" className="field" required />
      </div>
      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" name="age" className="mt-1 size-4 accent-[#ff7a1a]" required />
        <span>Confirmo que tenho 18 anos ou mais e que compreendo que os resultados dos jogos são aleatórios.</span>
      </label>
      <Feedback state={state} />
      <SubmitButton>Criar conta</SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotAction, initial);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">Email da conta</label>
        <input id="email" name="email" type="email" autoComplete="email" className="field" required />
      </div>
      <Feedback state={state} />
      <SubmitButton>Enviar link</SubmitButton>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetAction, initial);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="label" htmlFor="password">Nova password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" className="field" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirmar password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" className="field" required />
      </div>
      <Feedback state={state} />
      <SubmitButton>Guardar password</SubmitButton>
    </form>
  );
}

export function SetupForm() {
  const [state, action] = useActionState(setupAction, initial);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="setupToken">Token de configuração (SETUP_TOKEN)</label>
        <input id="setupToken" name="setupToken" type="password" autoComplete="off" className="field" required />
      </div>
      <div>
        <label className="label" htmlFor="email">Email do administrador</label>
        <input id="email" name="email" type="email" className="field" required />
      </div>
      <PhoneFields />
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" className="field" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirmar password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" className="field" required />
      </div>
      <Feedback state={state} />
      <SubmitButton>Criar administrador</SubmitButton>
    </form>
  );
}
