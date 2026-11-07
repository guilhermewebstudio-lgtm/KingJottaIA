"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Recarrega os dados do servidor de tempos a tempos (para ver os resultados automáticos a entrar). */
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
