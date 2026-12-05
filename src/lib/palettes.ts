// Temas de cor por segmento (gerado)
export const PALETTES = [
  {
    "id": "zaapo",
    "label": "Verde Neon Brilhante (padrão)",
    "colors": ["#0fb95b", "#b8f53a", "#f1fbf5"],
    "side": "#043526"
  },
  {
    "id": "midnight",
    "label": "Preto Premium – Azul",
    "colors": ["#3b6cff", "#f5a524", "#14141b"],
    "side": "#08080c"
  },
  {
    "id": "drb",
    "label": "DRB – Branco & Lilás",
    "colors": [
      "#6d3fd6",
      "#22e58f",
      "#f6f3fc"
    ]
  },
  {
    "id": "grafite",
    "label": "Preto Grafite – Lilás & Lima",
    "colors": ["#8b7cf6", "#c6f26b", "#17171a"],
    "side": "#0a0a0c"
  },
  {
    "id": "clinica",
    "label": "Clínica – Azul & Branco",
    "colors": [
      "#1d6fe0",
      "#0ea5e9",
      "#f3f7fc"
    ],
    "side": "#0f2f5c"
  },
  {
    "id": "odonto",
    "label": "Odontologia – Turquesa & Azul",
    "colors": [
      "#0e9f99",
      "#2563eb",
      "#f1fafa"
    ],
    "side": "#0b3c44"
  },
  {
    "id": "estetica",
    "label": "Estética – Rosé & Dourado",
    "colors": [
      "#c2577a",
      "#b08d57",
      "#fcf6f5"
    ],
    "side": "#4a1f2e"
  },
  {
    "id": "pizzaria",
    "label": "Pizzaria & Delivery – Amarelo & Laranja",
    "colors": [
      "#f97316",
      "#eab308",
      "#fffaf0"
    ],
    "side": "#7c2d12"
  },
  {
    "id": "marketing",
    "label": "Agência de Marketing – Magenta & Ciano",
    "colors": [
      "#db2777",
      "#0891b2",
      "#fbf5fb"
    ],
    "side": "#1a0b2e"
  },
  {
    "id": "executivo",
    "label": "Executivo – Azul-marinho & Dourado",
    "colors": [
      "#b8901c",
      "#1e3a8a",
      "#f6f7fb"
    ],
    "side": "#0f1b3d"
  },
  {
    "id": "saude",
    "label": "Saúde & Bem-estar – Verde & Branco",
    "colors": [
      "#16a34a",
      "#0d9488",
      "#f3faf5"
    ],
    "side": "#0d3b26"
  }
] as const;
export type PaletteId = (typeof PALETTES)[number]["id"];
