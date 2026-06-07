export const COLORS = {
  // ── Modern-tech dark surfaces (crisp blue-tinted dark; cards clearly raised) ─
  bg: "#1a2236", // lifted blue-slate canvas (lighter, less heavy)
  bgWarm: "#141b2c", // deeper sections
  card: "#28324a", // clearly-raised card (distinctly lighter than bg)
  cardAlt: "#33405c99", // raised inner panel
  panelDark: "#101624", // darkest inset panel

  // ── Borders / hairlines (the key modern-tech device) ──────
  border: "rgba(255,255,255,0.10)", // default hairline
  borderStrong: "rgba(255,255,255,0.18)", // emphasized hairline

  // ── Text (white on dark) ──────────────────────────────────
  text: "#f7f9fc", // near-white primary text
  textSoft: "#aab4c6", // muted slate secondary text
  textFaint: "#6b7689", // faint / captions
  textOnDark: "#f7f9fc", // text on darkest panels

  // ── Accent + support (orange-led, vivid on dark) ──────────
  orange: "#ff9248", // primary brand accent — clean warm orange, pops on blue-dark
  orangeDeep: "#ff7a2e",
  green: "#34d399", // emerald
  blue: "#5b9dff", // sky/indigo blue
  pink: "#f472b6",
  purple: "#a78bfa",
  teal: "#2dd4bf",
  red: "#fb7185",

  // ── Legacy aliases (kept so untouched code still resolves) ─
  darkGreen: "#101624",
  cream: "#1a2236",
  creamText: "#f3f5f9",
  forestGreen: "#f3f5f9",
  white: "#ffffff",
  black: "#000000",
} as const;

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
