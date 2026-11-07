"use client";

import { useActionState } from "react";
import { addResultsAction, clearResultsAction, undoResultAction, type FormState } from "@/app/actions";
import { SubmitButton } from "./SubmitButton";

export function ResultsAdmin({ game, hint, example }: { game: string; hint: string; example: string }) {
  const [state, action] = useActionState<FormState, FormData>(addResultsAction, {});
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">Catalogador interno</h2>
        <span className="badge badge-ativo">Só administradores</span>
      </div>
      <p className="mt-1 text-sm text-muted">{hint}</p>

      <form action={action} className="mt-4 space-y-3">
        <input type="hidden" name="game" value={game} />
        <textarea name="values" rows={2} className="field" placeholder={example} required />
        {state.error && <p role="alert" className="text-sm text-[#ffc7cd]">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-[#c9ffe6]">{state.message}</p>}
        <div className="flex flex-wrap gap-2">
          <SubmitButton className="btn btn-primary">Guardar resultados</SubmitButton>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <form action={undoResultAction}>
          <input type="hidden" name="game" value={game} />
          <button className="btn btn-ghost btn-sm" type="submit">Desfazer último</button>
        </form>
        <form action={clearResultsAction} className="flex items-center gap-2">
          <input type="hidden" name="game" value={game} />
          <input name="confirm" className="field !min-h-9 !w-40 !py-1 text-sm" placeholder="Escreve APAGAR" aria-label="Confirmação para apagar histórico" />
          <button className="btn btn-danger btn-sm" type="submit">Apagar histórico</button>
        </form>
      </div>
    </section>
  );
}
