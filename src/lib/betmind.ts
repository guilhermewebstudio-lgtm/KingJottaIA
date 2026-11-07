// Cliente da API WebSocket da BetMind: recebe os resultados e guarda-os no catalogador.
// Configuração (só por variáveis de ambiente, a chave nunca fica no código):
//   BETMIND_WS_URL        endereço wss://... completo (com a chave, se ela vai no URL)
//   BETMIND_AUTH_MESSAGE  opcional: texto enviado logo após ligar (se a chave vai numa mensagem)
import { toRound } from "./feed";
import { addApiResult } from "./results";

export type BetmindStatus = {
  enabled: boolean;
  state: "desligado" | "a ligar" | "ligado" | "erro";
  lastMessageAt: number | null;
  lastRoundAt: number | null;
  lastError: string;
  received: number;
  saved: number;
  ignored: number;
  recent: { at: number; raw: string; mapped: string | null }[];
};

type G = typeof globalThis & { __betmind?: BetmindStatus; __betmindStarted?: boolean };

const fresh = (): BetmindStatus => ({
  enabled: false, state: "desligado", lastMessageAt: null, lastRoundAt: null, lastError: "",
  received: 0, saved: 0, ignored: 0, recent: [],
});

export function getBetmindStatus(): BetmindStatus {
  const g = globalThis as G;
  return (g.__betmind ??= fresh());
}

async function asText(data: unknown): Promise<string> {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  if (typeof Blob !== "undefined" && data instanceof Blob) return data.text();
  return String(data);
}

export function handleMessage(text: string, st = getBetmindStatus()) {
  const now = Date.now();
  st.lastMessageAt = now;
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  for (const ev of Array.isArray(parsed) ? parsed : [parsed]) {
    st.received++;
    const round = toRound(ev);
    let mapped: string | null = null;
    if (round) {
      mapped = `${round.game} → ${round.value}`;
      if (addApiResult(round.game, round.value, round.extId)) { st.saved++; st.lastRoundAt = now; } else st.ignored++;
    } else st.ignored++;
    st.recent.push({ at: now, raw: (ev === null ? text : JSON.stringify(ev)).slice(0, 400), mapped });
    if (st.recent.length > 20) st.recent.shift();
  }
}

export function startBetmind() {
  const g = globalThis as G;
  const st = getBetmindStatus();
  const url = process.env.BETMIND_WS_URL?.trim();
  if (g.__betmindStarted || !url) return;
  if (!/^wss:\/\//i.test(url)) { st.state = "erro"; st.lastError = "BETMIND_WS_URL tem de começar por wss://"; return; }
  g.__betmindStarted = true;
  st.enabled = true;

  let ws: WebSocket | null = null;
  let attempt = 0;

  const connect = () => {
    st.state = "a ligar";
    ws = new WebSocket(url);
    ws.addEventListener("open", () => {
      attempt = 0; st.state = "ligado"; st.lastError = ""; st.lastMessageAt = Date.now();
      const auth = process.env.BETMIND_AUTH_MESSAGE;
      if (auth) ws?.send(auth);
    });
    ws.addEventListener("message", (e) => { asText(e.data).then((t) => handleMessage(t, st)).catch(() => {}); });
    ws.addEventListener("error", () => { st.state = "erro"; st.lastError = "Erro de ligação à BetMind."; });
    ws.addEventListener("close", () => {
      st.state = "erro"; if (!st.lastError) st.lastError = "Ligação fechada, a tentar de novo.";
      setTimeout(connect, Math.min(30_000, 1000 * 2 ** Math.min(attempt++, 5)));
    });
  };
  connect();

  // 90 s sem receber nada: recomeça a ligação.
  setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN && st.lastMessageAt && Date.now() - st.lastMessageAt > 90_000) ws.close();
  }, 30_000).unref?.();
}
