// Arranca com o servidor: liga à BetMind (se BETMIND_WS_URL estiver definido).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startBetmind } = await import("./lib/betmind");
    startBetmind();
  }
}
