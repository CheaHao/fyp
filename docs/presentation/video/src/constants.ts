export const COLORS = {
  // ── Light theme surfaces ──────────────────────────────────
  bg: "#faf3e4", // cream page background
  bgWarm: "#f5ecd8", // slightly deeper cream
  card: "#ffffff", // white card
  cardAlt: "#f3ede0", // subtle warm panel
  panelDark: "#26382f", // occasional dark panel (for charts that need contrast)

  // ── Text ──────────────────────────────────────────────────
  text: "#2a3d34", // forest primary text
  textSoft: "#5f6f64", // muted secondary text
  textFaint: "#9aa49c", // faint / captions
  textOnDark: "#fff4db", // text on the rare dark panel

  // ── Accent + support ──────────────────────────────────────
  orange: "#ff914d",
  orangeDeep: "#e8742f",
  green: "#2e9e6b",
  blue: "#3b82c4",
  pink: "#d4699a",
  purple: "#9b6bc4",
  teal: "#2aa198",
  red: "#e8694a",

  // ── Legacy aliases (kept so untouched code still resolves) ─
  darkGreen: "#26382f",
  cream: "#faf3e4",
  creamText: "#fff4db",
  forestGreen: "#2a3d34",
  white: "#ffffff",
  black: "#000000",
} as const;

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
