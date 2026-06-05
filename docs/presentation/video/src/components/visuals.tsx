import React from "react";
import { Img, interpolate } from "remotion";
import { COLORS } from "../constants";

/* ════════════════════════════════════════════════════════════════════════════
   ICONS — stroke-based inline SVG, scalable, currentColor-aware
   ════════════════════════════════════════════════════════════════════════════ */

type IconProps = { size?: number; color?: string; strokeWidth?: number };

const Svg: React.FC<IconProps & { children: React.ReactNode }> = ({
  size = 48,
  color = "currentColor",
  strokeWidth = 1.8,
  children,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const IconSearch: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></Svg>);
export const IconClock: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>);
export const IconMoney: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.2c0-1 1.1-1.7 2.5-1.7s2.5.8 2.5 1.8-1.1 1.5-2.5 1.7-2.5.8-2.5 1.8 1.1 1.7 2.5 1.7 2.5-.7 2.5-1.7" /></Svg>);
export const IconCalendar: React.FC<IconProps> = (p) => (<Svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 9h18M8 3v4M16 3v4" /></Svg>);
export const IconBuilding: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M4 21V6l8-3 8 3v15" /><path d="M4 21h16M9 9h.01M15 9h.01M9 13h.01M15 13h.01M9 17h.01M15 17h.01" /></Svg>);
export const IconChart: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M3 3v18h18" /><rect x="7" y="11" width="3" height="6" /><rect x="13" y="7" width="3" height="10" /></Svg>);
export const IconSpider: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="12" cy="12" r="3.5" /><path d="M12 8.5V4M8.5 12H3M15.5 12H21M9.5 9.5 6 6M14.5 9.5 18 6M9.5 14.5 6 18M14.5 14.5 18 18" /></Svg>);
export const IconGear: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" /></Svg>);
export const IconBrain: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8A2.5 2.5 0 0 0 8 17a2.5 2.5 0 0 0 4 1 2.5 2.5 0 0 0 4-1 2.5 2.5 0 0 0 3-4.2A3 3 0 0 0 18 7a3 3 0 0 0-3-3 2.5 2.5 0 0 0-3-1 2.5 2.5 0 0 0-3 1Z" /><path d="M12 5v13" /></Svg>);
export const IconBolt: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" /></Svg>);
export const IconDatabase: React.FC<IconProps> = (p) => (<Svg {...p}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></Svg>);
export const IconServer: React.FC<IconProps> = (p) => (<Svg {...p}><rect x="3" y="4" width="18" height="7" rx="1.5" /><rect x="3" y="13" width="18" height="7" rx="1.5" /><path d="M7 7.5h.01M7 16.5h.01" /></Svg>);
export const IconPhone: React.FC<IconProps> = (p) => (<Svg {...p}><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M11 18h2" /></Svg>);
export const IconGlobe: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18" /></Svg>);
export const IconCart: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.5 13h11l2-9H6" /></Svg>);
export const IconBell: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" /><path d="M10 19a2 2 0 0 0 4 0" /></Svg>);
export const IconMap: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" /></Svg>);
export const IconShield: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M12 3 5 6v5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></Svg>);
export const IconUser: React.FC<IconProps> = (p) => (<Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" /></Svg>);
export const IconTag: React.FC<IconProps> = (p) => (<Svg {...p}><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" /><circle cx="7.5" cy="7.5" r="1.2" /></Svg>);
export const IconCheck: React.FC<IconProps> = (p) => (<Svg {...p}><path d="m5 12 4 4 10-10" /></Svg>);

/* ════════════════════════════════════════════════════════════════════════════
   TECH LOGO — real brand logos via simpleicons CDN, with graceful fallback
   ════════════════════════════════════════════════════════════════════════════ */

export const TechLogo: React.FC<{
  slug?: string; // simpleicons slug, e.g. "react", "postgresql"
  hex?: string; // brand color hex without '#', e.g. "61DAFB"
  size?: number;
  fallbackIcon?: React.ReactNode; // shown when there is no simpleicons slug
}> = ({ slug, hex, size = 64, fallbackIcon }) => {
  if (!slug) {
    return <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center" }}>{fallbackIcon}</div>;
  }
  const url = hex ? `https://cdn.simpleicons.org/${slug}/${hex}` : `https://cdn.simpleicons.org/${slug}`;
  return <Img src={url} style={{ width: size, height: size, objectFit: "contain" }} />;
};

// A labelled technology card (logo + name + sub) for architecture / pipeline
export const TechCard: React.FC<{
  slug?: string;
  hex?: string;
  fallbackIcon?: React.ReactNode;
  name: string;
  sub?: string;
  brand: string; // border / accent color (#rrggbb)
  logoSize?: number;
  width?: number;
}> = ({ slug, hex, fallbackIcon, name, sub, brand, logoSize = 64, width }) => (
  <div style={{ width, flex: width ? undefined : 1, minWidth: 0, display: "flex", alignItems: "center", gap: 20, backgroundColor: COLORS.card, borderRadius: 16, padding: "26px 30px", boxShadow: "0 10px 28px rgba(38,61,52,0.1)", border: `2px solid ${brand}33` }}>
    <div style={{ width: logoSize, height: logoSize, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <TechLogo slug={slug} hex={hex} size={logoSize} fallbackIcon={fallbackIcon} />
    </div>
    <div>
      <div style={{ fontFamily: "Inter", fontSize: 27, color: COLORS.text, fontWeight: 700, lineHeight: 1.1 }}>{name}</div>
      {sub ? <div style={{ fontFamily: "Inter", fontSize: 18, color: COLORS.textSoft, fontWeight: 500, marginTop: 2 }}>{sub}</div> : null}
    </div>
  </div>
);

/* ════════════════════════════════════════════════════════════════════════════
   CHARTS — light-theme, progress-driven (0 → 1)
   ════════════════════════════════════════════════════════════════════════════ */

const GRID = "rgba(42,61,52,0.08)";

export const PriceBars: React.FC<{
  progress: number;
  items: { label: string; value: number; price: string; best?: boolean }[];
  width?: number;
}> = ({ progress, items, width = 520 }) => {
  const max = Math.max(...items.map((i) => i.value));
  return (
    <div style={{ width, display: "flex", flexDirection: "column", gap: 18 }}>
      {items.map((it, i) => {
        const reveal = interpolate(progress, [i * 0.12, i * 0.12 + 0.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const w = (it.value / max) * 100 * reveal;
        const color = it.best ? COLORS.green : "rgba(42,61,52,0.25)";
        return (
          <div key={it.label} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontFamily: "Inter", fontSize: 22, color: COLORS.text, fontWeight: it.best ? 700 : 400 }}>{it.label} {it.best ? "✓" : ""}</span>
              <span style={{ fontFamily: "Inter", fontSize: 24, color: it.best ? COLORS.green : COLORS.textSoft, fontWeight: it.best ? 700 : 400, opacity: reveal }}>{it.price}</span>
            </div>
            <div style={{ height: 18, borderRadius: 9, backgroundColor: GRID, overflow: "hidden" }}>
              <div style={{ width: `${w}%`, height: "100%", borderRadius: 9, backgroundColor: color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ForecastChart: React.FC<{ progress: number; width?: number; height?: number }> = ({ progress, width = 560, height = 300 }) => {
  const hist = [[0, 0.55], [0.12, 0.5], [0.24, 0.58], [0.36, 0.52], [0.48, 0.6]] as [number, number][];
  const fore = [[0.48, 0.6], [0.62, 0.66], [0.76, 0.74], [0.9, 0.82], [1, 0.9]] as [number, number][];
  const px = (x: number) => 40 + x * (width - 60);
  const py = (y: number) => height - 30 - y * (height - 60);
  const histPath = hist.map(([x, y], i) => `${i ? "L" : "M"}${px(x)} ${py(y)}`).join(" ");
  const forePath = fore.map(([x, y], i) => `${i ? "L" : "M"}${px(x)} ${py(y)}`).join(" ");
  const histLen = 600, foreLen = 500;
  const histDraw = interpolate(progress, [0, 0.5], [0, 1], { extrapolateRight: "clamp" });
  const foreDraw = interpolate(progress, [0.5, 1], [0, 1], { extrapolateLeft: "clamp" });
  const bandUp = fore.map(([x, y]) => `${px(x)},${py(y + 0.08)}`);
  const bandDn = fore.map(([x, y]) => `${px(x)},${py(y - 0.08)}`).reverse();
  const bandPts = [...bandUp, ...bandDn].join(" ");
  const bandOpacity = interpolate(progress, [0.55, 0.85], [0, 0.16], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <svg width={width} height={height}>
      {[0.25, 0.5, 0.75].map((g) => (<line key={g} x1={40} y1={py(g)} x2={width - 20} y2={py(g)} stroke={GRID} strokeWidth={1} />))}
      <polygon points={bandPts} fill={COLORS.orange} opacity={bandOpacity} />
      <path d={histPath} fill="none" stroke={COLORS.text} strokeWidth={3.5} strokeDasharray={histLen} strokeDashoffset={histLen * (1 - histDraw)} strokeLinecap="round" />
      <path d={forePath} fill="none" stroke={COLORS.orange} strokeWidth={3.5} strokeDasharray="8 8" opacity={foreDraw} strokeLinecap="round" />
      <line x1={px(0.48)} y1={20} x2={px(0.48)} y2={height - 30} stroke="rgba(42,61,52,0.2)" strokeWidth={1} strokeDasharray="4 4" opacity={interpolate(progress, [0.45, 0.55], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
    </svg>
  );
};

export const Donut: React.FC<{
  progress: number;
  segments: { label: string; pct: number; color: string }[];
  size?: number;
  centerLabel?: string;
}> = ({ progress, segments, size = 260, centerLabel = "SPEND" }) => {
  let acc = 0;
  const stops: string[] = [];
  segments.forEach((s) => {
    const start = acc;
    const end = acc + s.pct * progress;
    stops.push(`${s.color} ${start}% ${end}%`);
    acc += s.pct;
  });
  stops.push(`${GRID} ${acc * progress}% 100%`);
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <div style={{ width: size, height: size, borderRadius: "50%", background: `conic-gradient(${stops.join(", ")})` }} />
      <div style={{ position: "absolute", inset: size * 0.22, borderRadius: "50%", backgroundColor: COLORS.card, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", boxShadow: "inset 0 0 0 1px rgba(42,61,52,0.06)" }}>
        <span style={{ fontFamily: "Bebas Neue", fontSize: size * 0.16, color: COLORS.text }}>{centerLabel}</span>
        <span style={{ fontFamily: "Inter", fontSize: size * 0.06, color: COLORS.textSoft }}>by category</span>
      </div>
    </div>
  );
};

export const TrendLine: React.FC<{ progress: number; width?: number; height?: number; color?: string }> = ({ progress, width = 520, height = 240, color = COLORS.orange }) => {
  const pts = [0.3, 0.5, 0.42, 0.65, 0.55, 0.8, 0.72, 0.95] as number[];
  const px = (i: number) => 30 + (i / (pts.length - 1)) * (width - 50);
  const py = (v: number) => height - 25 - v * (height - 50);
  const path = pts.map((v, i) => `${i ? "L" : "M"}${px(i)} ${py(v)}`).join(" ");
  const len = 900;
  const dotI = Math.min(pts.length - 1, Math.floor(progress * (pts.length - 1) + 0.001));
  return (
    <svg width={width} height={height}>
      {[0.25, 0.5, 0.75].map((g) => (<line key={g} x1={30} y1={py(g)} x2={width - 20} y2={py(g)} stroke={GRID} strokeWidth={1} />))}
      <path d={path} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - progress)} />
      {progress > 0.05 && <circle cx={px(dotI)} cy={py(pts[dotI])} r={6} fill={color} />}
    </svg>
  );
};

export const GrowthArea: React.FC<{ progress: number; width?: number; height?: number }> = ({ progress, width = 600, height = 320 }) => {
  const pts = [0.3, 0.36, 0.34, 0.45, 0.52, 0.6, 0.72, 0.85, 1.0] as number[];
  const n = pts.length;
  const visible = Math.max(2, Math.ceil(progress * n));
  const px = (i: number) => 20 + (i / (n - 1)) * (width - 40);
  const py = (v: number) => height - 20 - v * (height - 50);
  const shown = pts.slice(0, visible);
  const line = shown.map((v, i) => `${i ? "L" : "M"}${px(i)} ${py(v)}`).join(" ");
  const area = `${line} L ${px(visible - 1)} ${height - 20} L ${px(0)} ${height - 20} Z`;
  return (
    <svg width={width} height={height}>
      <defs>
        <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={COLORS.orange} stopOpacity="0.4" />
          <stop offset="100%" stopColor={COLORS.orange} stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => (<line key={g} x1={20} y1={py(g)} x2={width - 20} y2={py(g)} stroke={GRID} strokeWidth={1} />))}
      <path d={area} fill="url(#growthGrad)" />
      <path d={line} fill="none" stroke={COLORS.orange} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

/* ════════════════════════════════════════════════════════════════════════════
   DIAGRAM PRIMITIVES (light theme)
   ════════════════════════════════════════════════════════════════════════════ */

export const Node: React.FC<{
  icon?: React.ReactNode;
  label: string;
  sub?: string;
  color: string;
  opacity?: number;
  scale?: number;
  width?: number;
}> = ({ icon, label, sub, color, opacity = 1, scale = 1, width = 180 }) => (
  <div style={{ width, opacity, transform: `scale(${scale})`, backgroundColor: COLORS.card, border: `2px solid ${color}`, borderRadius: 14, padding: "16px 18px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, boxShadow: `0 10px 30px ${color}22` }}>
    {icon ? <div style={{ color }}>{icon}</div> : null}
    <span style={{ fontFamily: "Bebas Neue", fontSize: 24, color: COLORS.text, letterSpacing: "0.04em", textAlign: "center", lineHeight: 1.1 }}>{label}</span>
    {sub ? <span style={{ fontFamily: "Inter", fontSize: 13, color: COLORS.textSoft, textAlign: "center" }}>{sub}</span> : null}
  </div>
);

export const FlowArrow: React.FC<{
  progress: number;
  length: number;
  vertical?: boolean;
  color?: string;
  frame?: number;
}> = ({ progress, length, vertical, color = COLORS.orange, frame = 0 }) => {
  const grow = interpolate(progress, [0, 1], [0, length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const dashShift = (frame * 0.6) % 20;
  if (vertical) {
    return (
      <svg width={20} height={length} style={{ overflow: "visible" }}>
        <line x1={10} y1={0} x2={10} y2={grow} stroke={color} strokeWidth={3} strokeDasharray="6 6" strokeDashoffset={-dashShift} />
        {progress > 0.9 && <path d={`M4 ${length - 10} L10 ${length} L16 ${length - 10}`} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    );
  }
  return (
    <svg width={length} height={20} style={{ overflow: "visible" }}>
      <line x1={0} y1={10} x2={grow} y2={10} stroke={color} strokeWidth={3} strokeDasharray="6 6" strokeDashoffset={-dashShift} />
      {progress > 0.9 && <path d={`M${length - 10} 4 L${length} 10 L${length - 10} 16`} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
};
