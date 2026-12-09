// Ícones do menu no estilo dos apps de banco: azulejo discreto (vidro levemente colorido),
// borda fina e ícone de traço fino na cor da função. Nada de degradê "de brinquedo".
export const TILE: Record<string, [string, string]> = {
  green: ["#34d399", "#047857"], lime: ["#a3e635", "#4d7c0f"], blue: ["#60a5fa", "#1d4ed8"], sky: ["#38bdf8", "#0369a1"], purple: ["#a78bfa", "#6d28d9"],
  pink: ["#f472b6", "#be185d"], orange: ["#fb923c", "#c2410c"], red: ["#f87171", "#b91c1c"], teal: ["#2dd4bf", "#0f766e"], yellow: ["#fbbf24", "#a16207"],
  indigo: ["#818cf8", "#4338ca"], slate: ["#94a3b8", "#334155"], cyan: ["#22d3ee", "#0e7490"],
};

export function IconTile({ icon: Icon, color = "green", size = 34 }: { icon: React.ElementType; color?: keyof typeof TILE | string; size?: number }) {
  const [a, b] = TILE[color] ?? TILE.green;
  return (
    <span
      className="icon-tile relative inline-flex shrink-0 items-center justify-center rounded-[9px]"
      style={{ width: size, height: size, ["--c1" as string]: a, ["--c2" as string]: b, background: `linear-gradient(160deg, ${a}29, ${b}1a)`, border: `1px solid ${a}40`, boxShadow: "inset 0 1px 0 rgba(255,255,255,.07)" }}
    >
      <Icon style={{ width: size * 0.54, height: size * 0.54 }} strokeWidth={1.7} />
    </span>
  );
}

// Calendário "de verdade": folhinha branca com a faixa do mês e o dia de hoje
export function CalendarTile({ size = 34 }: { size?: number }) {
  const now = new Date();
  const day = now.getDate();
  const mon = now.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toUpperCase();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0" aria-hidden>
      <rect x="1" y="2" width="38" height="37" rx="8" fill="#fff" />
      <path d="M1 10a8 8 0 0 1 8-8h22a8 8 0 0 1 8 8v4H1z" fill="#1a73e8" />
      <text x="20" y="11.6" textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff" fontFamily="Inter,Arial,sans-serif" letterSpacing=".5">{mon}</text>
      <text x="20" y="32" textAnchor="middle" fontSize="16" fontWeight="800" fill="#1f2937" fontFamily="Inter,Arial,sans-serif">{day}</text>
      <rect x="1" y="2" width="38" height="37" rx="8" fill="none" stroke="rgba(0,0,0,.08)" />
    </svg>
  );
}

