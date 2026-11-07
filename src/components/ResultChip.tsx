import { colorOf, GAMES, type GameSlug } from "@/lib/games";

export function ResultChip({ game, value, delay = 0 }: { game: GameSlug; value: string; delay?: number }) {
  let tone: string;
  let text: string;
  if (game === "immersive-roulette") {
    tone = { red: "chip-red", black: "chip-black", green: "chip-green" }[colorOf(Number(value))];
    text = value;
  } else {
    const o = GAMES[game].outcomes.find((x) => x.key === value);
    tone = `chip-${o?.tone ?? "black"}`;
    text = o?.short ?? "?";
  }
  return (
    <span className={`chip ${tone}`} style={{ animationDelay: `${Math.min(delay, 600)}ms` }} title={value}>
      {text}
    </span>
  );
}
