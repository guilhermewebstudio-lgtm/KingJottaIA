import { beforeEach, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = ":memory:";

import { resetDbForTests } from "@/lib/db";
import { mapGame, mapWinner, toRound } from "@/lib/feed";
import { getValues } from "@/lib/results";
import { handleMessage, getBetmindStatus } from "@/lib/betmind";

describe("feed BetMind", () => {
  beforeEach(() => resetDbForTests());

  it("reconhece os jogos", () => {
    expect(mapGame("Bac Bo")).toBe("bac-bo");
    expect(mapGame("football_studio")).toBe("football-studio");
    expect(mapGame("Immersive Roulette")).toBe("immersive-roulette");
    expect(mapGame("Lightning Roulette")).toBeNull();
    expect(mapGame("Baccarat")).toBeNull();
  });

  it("traduz vencedores", () => {
    expect(mapWinner("bac-bo", "Player")).toBe("player");
    expect(mapWinner("bac-bo", "BANKER")).toBe("banker");
    expect(mapWinner("football-studio", "Home")).toBe("vermelho");
    expect(mapWinner("football-studio", "away")).toBe("azul");
    expect(mapWinner("football-studio", "Tie")).toBe("empate");
    expect(mapWinner("immersive-roulette", 17)).toBe("17");
    expect(mapWinner("immersive-roulette", "40")).toBeNull();
    expect(mapWinner("bac-bo", "xyz")).toBeNull();
  });

  it("ignora mensagens que não são resultados nossos", () => {
    expect(toRound({ provider: "pragmatic", status: "result", game: "bacbo", winner: "player" })).toBeNull();
    expect(toRound({ provider: "evolution", status: "betting", game: "bacbo", winner: "player" })).toBeNull();
    expect(toRound({ provider: "evolution", status: "result", game: "bacbo" })).toBeNull();
    expect(toRound("olá")).toBeNull();
  });

  it("guarda resultados, sem duplicar a mesma ronda", () => {
    const st = { ...getBetmindStatus(), received: 0, saved: 0, ignored: 0, recent: [] };
    const msg = JSON.stringify({ provider: "evolution", status: "result", game: "Bac Bo", winner: "Banker", timestamp: 1000 });
    handleMessage(msg, st);
    handleMessage(msg, st);
    handleMessage(JSON.stringify([{ provider: "evolution", status: "result", game: "Football Studio", winner: "Home", timestamp: 2000 }]), st);
    expect(st.saved).toBe(2);
    expect(st.ignored).toBe(1);
    expect(getValues("bac-bo")).toEqual(["banker"]);
    expect(getValues("football-studio")).toEqual(["vermelho"]);
  });
});
