// Tradução das mensagens da API da BetMind para os resultados da app.
// Função pura (sem rede nem base de dados) para ser fácil de testar.
import type { GameSlug } from "./games";

export type Round = { game: GameSlug; value: string; extId: string | null };

const key = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function mapGame(raw: unknown): GameSlug | null {
  const k = key(raw);
  if (k.includes("bacbo")) return "bac-bo";
  if (k.includes("footballstudio")) return "football-studio";
  if (k.includes("immersive") && (k.includes("roulette") || k.includes("roleta"))) return "immersive-roulette";
  return null;
}

// Football Studio (Evolution): Home = vermelho, Away = azul. Bac Bo: Player = azul, Banker = vermelho.
const WINNERS: Record<Exclude<GameSlug, "immersive-roulette">, Record<string, string>> = {
  "bac-bo": {
    player: "player", p: "player", blue: "player", azul: "player",
    banker: "banker", b: "banker", red: "banker", vermelho: "banker",
    tie: "tie", t: "tie", empate: "tie", draw: "tie",
  },
  "football-studio": {
    home: "vermelho", casa: "vermelho", h: "vermelho", c: "vermelho", red: "vermelho", vermelho: "vermelho",
    away: "azul", visitante: "azul", a: "azul", v: "azul", blue: "azul", azul: "azul",
    tie: "empate", t: "empate", empate: "empate", draw: "empate",
  },
};

export function mapWinner(game: GameSlug, raw: unknown): string | null {
  if (game === "immersive-roulette") {
    const n = typeof raw === "number" ? raw : /^\d{1,2}$/.test(String(raw ?? "").trim()) ? Number(raw) : NaN;
    return Number.isInteger(n) && n >= 0 && n <= 36 ? String(n) : null;
  }
  return WINNERS[game][key(raw)] ?? null;
}

/** Devolve o round se a mensagem for um resultado de um dos nossos jogos; caso contrário null. */
export function toRound(msg: unknown): Round | null {
  if (!msg || typeof msg !== "object") return null;
  const m = msg as Record<string, unknown>;
  if (m.provider !== undefined && key(m.provider) !== "evolution") return null;
  if (m.status !== undefined && !["result", "finished", "resolved", "completed"].includes(key(m.status))) return null;
  const game = mapGame(m.game ?? m.gameName ?? m.table);
  if (!game) return null;
  const value = mapWinner(game, m.winner ?? m.result ?? m.number);
  if (!value) return null;
  const id = m.id ?? m.roundId ?? m.round_id;
  const ts = m.timestamp ?? m.ts;
  const extId = id !== undefined ? `${game}:${id}` : ts !== undefined ? `${game}:${ts}` : null;
  return { game, value, extId };
}
