// Ícone "realista" das funções: azulejo com degradê vivo, brilho e sombra (estilo apps modernos)
export const TILE: Record<string, [string, string]> = {
  green: ["#22e07a", "#0a9f4c"], lime: ["#c6f53d", "#7cc317"], blue: ["#4f8bff", "#1d4ed8"], sky: ["#38c8ff", "#0284c7"], purple: ["#a78bfa", "#6d28d9"],
  pink: ["#ff6fb1", "#db2777"], orange: ["#ffb347", "#f97316"], red: ["#ff6b6b", "#dc2626"], teal: ["#2ee6c8", "#0d9488"], yellow: ["#ffd84d", "#eab308"],
  indigo: ["#818cf8", "#4338ca"], slate: ["#94a3b8", "#475569"], cyan: ["#5eead4", "#0891b2"],
};

export function IconTile({ icon: Icon, color = "green", size = 34 }: { icon: React.ElementType; color?: keyof typeof TILE | string; size?: number }) {
  const [a, b] = TILE[color] ?? TILE.green;
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] text-white"
      style={{ width: size, height: size, background: `linear-gradient(145deg, ${a}, ${b})`, boxShadow: `0 4px 12px ${b}55, inset 0 1px 0 rgba(255,255,255,.45), inset 0 -2px 0 rgba(0,0,0,.12)` }}
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-[10px] bg-gradient-to-b from-white/35 to-transparent" />
      <Icon className="relative" style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={2.2} />
    </span>
  );
}
