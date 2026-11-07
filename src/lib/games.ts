// Regras e estatísticas descritivas dos jogos.
// Tudo aqui é puro (sem base de dados) para ser fácil de testar.
// IMPORTANTE: estas funções DESCREVEM o histórico introduzido. Não preveem nada:
// cada ronda é independente das anteriores.

export type GameSlug = "football-studio" | "bac-bo" | "immersive-roulette";

export const GAME_SLUGS: GameSlug[] = ["bac-bo", "football-studio", "immersive-roulette"];

export function isGameSlug(value: string): value is GameSlug {
  return (GAME_SLUGS as string[]).includes(value);
}

export type Outcome = { key: string; label: string; short: string; tone: "blue" | "red" | "gold" | "green" | "black" };

export type GameDef = {
  slug: GameSlug;
  name: string;
  tagline: string;
  outcomes: Outcome[]; // vazio na roleta (números 0–36)
  inputHint: string;
  inputExample: string;
};

export const GAMES: Record<GameSlug, GameDef> = {
  "football-studio": {
    slug: "football-studio",
    name: "Football Studio",
    tagline: "Azul, vermelho ou empate",
    outcomes: [
      { key: "azul", label: "Azul", short: "A", tone: "blue" },
      { key: "vermelho", label: "Vermelho", short: "V", tone: "red" },
      { key: "empate", label: "Empate", short: "E", tone: "gold" },
    ],
    inputHint: "Separa por vírgulas, espaços ou setas. Aceita: azul/a, vermelho/v, empate/e.",
    inputExample: "Azul, Azul, Vermelho, Azul",
  },
  "bac-bo": {
    slug: "bac-bo",
    name: "Bac Bo",
    tagline: "Player, banker ou tie",
    outcomes: [
      { key: "player", label: "Player", short: "P", tone: "blue" },
      { key: "banker", label: "Banker", short: "B", tone: "red" },
      { key: "tie", label: "Tie", short: "T", tone: "gold" },
    ],
    inputHint: "Separa por vírgulas, espaços ou setas. Aceita: player/p, banker/b, tie/t/empate.",
    inputExample: "Player, Banker, Player, Tie",
  },
  "immersive-roulette": {
    slug: "immersive-roulette",
    name: "Immersive Roulette",
    tagline: "Dúzias e colunas",
    outcomes: [],
    inputHint: "Números de 0 a 36 separados por vírgulas, espaços ou setas.",
    inputExample: "12, 24, 8, 19",
  },
};

const ALIASES: Record<Exclude<GameSlug, "immersive-roulette">, Record<string, string>> = {
  "football-studio": {
    azul: "azul", a: "azul", blue: "azul",
    vermelho: "vermelho", v: "vermelho", red: "vermelho", r: "vermelho",
    empate: "empate", e: "empate", tie: "empate", t: "empate",
  },
  "bac-bo": {
    player: "player", p: "player", azul: "player", blue: "player",
    banker: "banker", b: "banker", vermelho: "banker", red: "banker",
    tie: "tie", t: "tie", empate: "tie", e: "tie",
  },
};

export type ParseResult = { values: string[]; errors: string[] };

export const MAX_BATCH = 200;

/** Converte texto livre numa lista de resultados válidos (strings canónicas). */
export function parseResults(game: GameSlug, input: string): ParseResult {
  const tokens = input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[\s,;|>→\-]+/)
    .filter(Boolean);

  const values: string[] = [];
  const errors: string[] = [];

  if (tokens.length > MAX_BATCH) {
    return { values: [], errors: [`Máximo de ${MAX_BATCH} resultados de cada vez.`] };
  }

  for (const token of tokens) {
    if (game === "immersive-roulette") {
      if (/^\d{1,2}$/.test(token) && Number(token) >= 0 && Number(token) <= 36) {
        values.push(String(Number(token)));
      } else {
        errors.push(`"${token}" não é um número válido (0–36).`);
      }
    } else {
      const canonical = ALIASES[game][token];
      if (canonical) values.push(canonical);
      else errors.push(`"${token}" não é um resultado válido.`);
    }
  }
  return { values, errors };
}

export function outcomeLabel(game: GameSlug, value: string): string {
  if (game === "immersive-roulette") return value;
  return GAMES[game].outcomes.find((o) => o.key === value)?.label ?? value;
}

// ---------- Roleta ----------

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

/** 0 devolve null: o zero não pertence a nenhuma dúzia. */
export function dozenOf(n: number): 1 | 2 | 3 | null {
  if (n < 1 || n > 36) return null;
  return n <= 12 ? 1 : n <= 24 ? 2 : 3;
}

/** 0 devolve null: o zero não pertence a nenhuma coluna. 1.ª coluna = 1,4,7…; 2.ª = 2,5,8…; 3.ª = 3,6,9… */
export function columnOf(n: number): 1 | 2 | 3 | null {
  if (n < 1 || n > 36) return null;
  const r = n % 3;
  return r === 1 ? 1 : r === 2 ? 2 : 3;
}

export function colorOf(n: number): "red" | "black" | "green" {
  if (n === 0) return "green";
  return RED_NUMBERS.has(n) ? "red" : "black";
}

// ---------- Estatísticas descritivas ----------

export type Streak = { value: string; length: number };

export function currentStreak(values: string[]): Streak | null {
  if (values.length === 0) return null;
  const last = values[values.length - 1];
  let length = 0;
  for (let i = values.length - 1; i >= 0 && values[i] === last; i--) length++;
  return { value: last, length };
}

export function longestStreaks(values: string[]): Record<string, number> {
  const best: Record<string, number> = {};
  let run = 0;
  for (let i = 0; i < values.length; i++) {
    run = i > 0 && values[i] === values[i - 1] ? run + 1 : 1;
    best[values[i]] = Math.max(best[values[i]] ?? 0, run);
  }
  return best;
}

export type Frequency = { key: string; label: string; count: number; pct: number; expectedPct?: number };

function toFrequencies(
  counts: Record<string, number>,
  keys: { key: string; label: string; expectedPct?: number }[],
  total: number,
): Frequency[] {
  return keys.map((k) => ({
    key: k.key,
    label: k.label,
    count: counts[k.key] ?? 0,
    pct: total === 0 ? 0 : ((counts[k.key] ?? 0) / total) * 100,
    expectedPct: k.expectedPct,
  }));
}

// Referência teórica (dados/roleta justos). Football Studio não tem referência aqui de propósito.
// Bac Bo: P(empate) = 146/1296 (soma de dois dados iguais); player = banker = (1 - 146/1296) / 2.
const BAC_BO_TIE = (146 / 1296) * 100;
const BAC_BO_SIDE = (100 - BAC_BO_TIE) / 2;

export type GameStats = {
  total: number;
  streak: Streak | null;
  longest: Record<string, number>;
  frequencies: Frequency[]; // categoria principal
  extra: { title: string; items: Frequency[] }[]; // roleta: dúzias, colunas, zero, cor
};

export function computeStats(game: GameSlug, values: string[]): GameStats {
  const total = values.length;
  const streak = currentStreak(values);
  const longest = longestStreaks(values);

  if (game === "immersive-roulette") {
    const nums = values.map(Number);
    const count = (pred: (n: number) => boolean) => nums.filter(pred).length;
    const pct = (c: number) => (total === 0 ? 0 : (c / total) * 100);

    const dozens: Frequency[] = [1, 2, 3].map((d) => {
      const c = count((n) => dozenOf(n) === d);
      return { key: `d${d}`, label: `${d}.ª dúzia (${(d - 1) * 12 + 1}–${d * 12})`, count: c, pct: pct(c), expectedPct: (12 / 37) * 100 };
    });
    const columns: Frequency[] = [1, 2, 3].map((col) => {
      const c = count((n) => columnOf(n) === col);
      return { key: `c${col}`, label: `${col}.ª coluna`, count: c, pct: pct(c), expectedPct: (12 / 37) * 100 };
    });
    const zeroCount = count((n) => n === 0);
    const zero: Frequency[] = [{ key: "zero", label: "Zero", count: zeroCount, pct: pct(zeroCount), expectedPct: (1 / 37) * 100 }];
    const colors: Frequency[] = (["red", "black", "green"] as const).map((c) => {
      const cnt = count((n) => colorOf(n) === c);
      return {
        key: c,
        label: c === "red" ? "Vermelho" : c === "black" ? "Preto" : "Verde (0)",
        count: cnt,
        pct: pct(cnt),
        expectedPct: ((c === "green" ? 1 : 18) / 37) * 100,
      };
    });

    return {
      total,
      streak,
      longest,
      frequencies: zero,
      extra: [
        { title: "Dúzias", items: dozens },
        { title: "Colunas", items: columns },
        { title: "Cor", items: colors },
      ],
    };
  }

  const def = GAMES[game];
  const counts: Record<string, number> = {};
  for (const v of values) counts[v] = (counts[v] ?? 0) + 1;

  const keys = def.outcomes.map((o) => {
    let expectedPct: number | undefined;
    if (game === "bac-bo") expectedPct = o.key === "tie" ? BAC_BO_TIE : BAC_BO_SIDE;
    return { key: o.key, label: o.label, expectedPct };
  });

  return { total, streak, longest, frequencies: toFrequencies(counts, keys, total), extra: [] };
}

export const RESPONSIBLE_NOTICE =
  "Os resultados dos jogos de casino são aleatórios e cada ronda é independente das anteriores. " +
  "Estas estatísticas descrevem apenas o histórico introduzido e não preveem resultados futuros. " +
  "Jogar envolve risco de perda. Apenas para maiores de 18 anos. Joga com responsabilidade.";
