import { describe, expect, it } from "vitest";
import {
  colorOf,
  columnOf,
  computeStats,
  currentStreak,
  dozenOf,
  longestStreaks,
  parseResults,
} from "@/lib/games";

describe("parseResults", () => {
  it("Football Studio aceita nomes, iniciais e setas", () => {
    const r = parseResults("football-studio", "Azul → Azul, vermelho  V e");
    expect(r.errors).toEqual([]);
    expect(r.values).toEqual(["azul", "azul", "vermelho", "vermelho", "empate"]);
  });

  it("Bac Bo aceita player/banker/tie e empate", () => {
    const r = parseResults("bac-bo", "Player → Banker → Player → Tie, empate");
    expect(r.errors).toEqual([]);
    expect(r.values).toEqual(["player", "banker", "player", "tie", "tie"]);
  });

  it("Roleta aceita 0–36 e rejeita fora do intervalo", () => {
    expect(parseResults("immersive-roulette", "12 → 24 → 8 → 19").values).toEqual(["12", "24", "8", "19"]);
    expect(parseResults("immersive-roulette", "0, 36").values).toEqual(["0", "36"]);
    expect(parseResults("immersive-roulette", "37").errors).toHaveLength(1);
    expect(parseResults("immersive-roulette", "abc").errors).toHaveLength(1);
  });

  it("rejeita lotes enormes", () => {
    const big = Array(201).fill("1").join(",");
    expect(parseResults("immersive-roulette", big).errors).toHaveLength(1);
  });

  it("rejeita valores de outro jogo", () => {
    expect(parseResults("football-studio", "banker").errors).toHaveLength(1);
  });
});

describe("roleta: dúzias, colunas, cores", () => {
  it("dúzias", () => {
    expect([1, 12, 13, 24, 25, 36].map(dozenOf)).toEqual([1, 1, 2, 2, 3, 3]);
  });
  it("colunas", () => {
    expect([1, 4, 34].map(columnOf)).toEqual([1, 1, 1]);
    expect([2, 5, 35].map(columnOf)).toEqual([2, 2, 2]);
    expect([3, 6, 36].map(columnOf)).toEqual([3, 3, 3]);
  });
  it("o zero não pertence a nenhuma dúzia nem coluna", () => {
    expect(dozenOf(0)).toBeNull();
    expect(columnOf(0)).toBeNull();
    expect(colorOf(0)).toBe("green");
  });
  it("cores", () => {
    expect(colorOf(1)).toBe("red");
    expect(colorOf(2)).toBe("black");
    expect(colorOf(36)).toBe("red");
  });
});

describe("estatísticas descritivas", () => {
  it("sequência atual e maiores sequências", () => {
    const v = ["azul", "azul", "vermelho", "vermelho", "vermelho", "azul"];
    expect(currentStreak(v)).toEqual({ value: "azul", length: 1 });
    expect(longestStreaks(v)).toEqual({ azul: 2, vermelho: 3 });
    expect(currentStreak([])).toBeNull();
  });

  it("frequências do Football Studio somam 100%", () => {
    const s = computeStats("football-studio", ["azul", "azul", "vermelho", "empate"]);
    expect(s.total).toBe(4);
    expect(s.frequencies.find((f) => f.key === "azul")?.pct).toBe(50);
    expect(s.frequencies.reduce((a, f) => a + f.pct, 0)).toBeCloseTo(100);
  });

  it("referência teórica do Bac Bo soma 100%", () => {
    const s = computeStats("bac-bo", ["player"]);
    expect(s.frequencies.reduce((a, f) => a + (f.expectedPct ?? 0), 0)).toBeCloseTo(100);
  });

  it("roleta: zero fica fora das dúzias e colunas", () => {
    const s = computeStats("immersive-roulette", ["0", "5", "14", "30", "0"]);
    const dozens = s.extra.find((e) => e.title === "Dúzias")!.items;
    const cols = s.extra.find((e) => e.title === "Colunas")!.items;
    expect(dozens.reduce((a, f) => a + f.count, 0)).toBe(3);
    expect(cols.reduce((a, f) => a + f.count, 0)).toBe(3);
    expect(s.frequencies[0].count).toBe(2); // zero
  });

  it("sem dados não divide por zero", () => {
    const s = computeStats("immersive-roulette", []);
    expect(s.total).toBe(0);
    expect(s.streak).toBeNull();
    expect(s.extra[0].items.every((f) => f.pct === 0)).toBe(true);
  });
});
