import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import {
  TechCard, TechLogo,
  IconUser, IconTag, IconCart, IconBuilding, IconChart, IconShield,
  IconCheck, IconGear, IconGlobe, IconMap,
} from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

// ── Timing (3750 = 125s) ────────────────────────────────────────────────────
// A1 map        0    – 480
// A2 mods 1-2   450  – 870
// A3 mods 3-4   840  – 1260
// A4 mods 5-6   1230 – 1650
// B  arch       1620 – 2700
// C  pipeline   2670 – 3750

const CX = 960, CY = 560, R = 300;
const MODULES = [
  { name: "Profile", icon: IconUser, color: COLORS.orange, ang: -90, contents: ["Registration & login", "JWT access + refresh tokens", "Role-based access guards", "bcrypt password hashing"] },
  { name: "Price", icon: IconTag, color: COLORS.green, ang: -30, contents: ["Full-text product search", "Cross-store comparison", "Prophet ML forecasting", "Price-drop alerts"] },
  { name: "Cart", icon: IconCart, color: COLORS.blue, ang: 30, contents: ["Virtual shopping cart", "Smart basket solver", "Cheapest-store combination", "Nearby store locator"] },
  { name: "Financial Aid", icon: IconBuilding, color: COLORS.pink, ang: 90, contents: ["SARA & MyKasih support", "Eligible item filtering", "Balance-aware planner", "Partner store map"] },
  { name: "Analytics", icon: IconChart, color: COLORS.purple, ang: 150, contents: ["Record spending", "Category breakdown", "Monthly trend analysis", "Personalized tips"] },
  { name: "Admin", icon: IconShield, color: COLORS.teal, ang: 210, contents: ["System health monitoring", "Aid eligibility CRUD", "Job & queue control", "Staff & user management"] },
];

// ── Module detail card (big) ─────────────────────────────────────────────────
const ModCard: React.FC<{ m: typeof MODULES[number]; start: number }> = ({ m, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const op = fadeIn(frame, start, start + 30);
  const y = spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 200 }, from: 80, to: 0 });
  const Ico = m.icon;
  return (
    <div style={{ flex: 1, opacity: op, transform: `translateY(${y}px)`, backgroundColor: COLORS.card, borderRadius: 16, padding: "44px 48px", display: "flex", flexDirection: "column", gap: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.1)", borderTop: `6px solid ${m.color}`, position: "relative", overflow: "hidden" }}>
      {/* graphic watermark */}
      <div style={{ position: "absolute", right: -30, bottom: -30, opacity: 0.12 }}><Ico size={260} color={m.color} /></div>
      <div style={{ display: "flex", alignItems: "center", gap: 22, zIndex: 1 }}>
        <div style={{ width: 96, height: 96, borderRadius: 14, backgroundColor: `${m.color}33`, display: "flex", alignItems: "center", justifyContent: "center" }}><Ico size={56} color={m.color} /></div>
        <span style={{ fontFamily: bebas, fontSize: 64, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 1 }}>{m.name}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, zIndex: 1 }}>
        {m.contents.map((c, i) => {
          const cop = fadeIn(frame, start + 30 + i * 25, start + 55 + i * 25);
          return (
            <div key={c} style={{ opacity: cop, display: "flex", alignItems: "center", gap: 14 }}>
              <IconCheck size={26} color={m.color} strokeWidth={2.5} />
              <span style={{ fontFamily: inter, fontSize: 28, color: COLORS.text, fontWeight: 500 }}>{c}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const DoubleArrow: React.FC<{ opacity: number }> = ({ opacity }) => (
  <svg width={24} height={46} style={{ opacity }}>
    <line x1={12} y1={8} x2={12} y2={38} stroke="rgba(170,180,198,0.6)" strokeWidth={3} />
    <path d="M6 13 L12 5 L18 13" fill="none" stroke="rgba(170,180,198,0.6)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6 33 L12 41 L18 33" fill="none" stroke="rgba(170,180,198,0.6)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PipeArrow: React.FC<{ opacity: number; frame: number }> = ({ opacity, frame }) => {
  const shift = (frame * 0.7) % 18;
  return (
    <svg width={80} height={24} style={{ opacity, overflow: "visible" }}>
      <line x1={0} y1={12} x2={62} y2={12} stroke={COLORS.orange} strokeWidth={4} strokeDasharray="7 7" strokeDashoffset={-shift} />
      <path d="M60 5 L72 12 L60 19" fill="none" stroke={COLORS.orange} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const Section06Architecture: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const a1 = fade(frame, 0, 30, 450, 480);
  const a1Title = fadeIn(frame, 30, 70);
  const hubScale = spring({ frame: frame - 80, fps, config: { damping: 12, stiffness: 200 }, from: 0, to: 1 });
  const hubOp = fadeIn(frame, 80, 120);

  const a2 = fade(frame, 450, 480, 840, 870);
  const a3 = fade(frame, 840, 870, 1230, 1260);
  const a4 = fade(frame, 1230, 1260, 1620, 1650);

  const b = fade(frame, 1620, 1680, 2640, 2700);
  const bTitle = fadeIn(frame, 1680, 1720);

  const c = fade(frame, 2670, 2730, 3690, 3750);
  const cTitle = fadeIn(frame, 2730, 2770);
  const zeroOp = fadeIn(frame, 3420, 3480);

  // Architecture: CLIENT (top) ↕ API ↕ WORKER ↕ DATA SOURCES (bottom)
  const ARCH = [
    { label: "CLIENT", color: COLORS.orange, items: [
      { slug: "react", hex: "0aa5c4", name: "React Native", sub: "iOS · Android" },
      { slug: "nextdotjs", hex: "2a3d34", name: "Next.js 15", sub: "Web · Staff portal" },
    ]},
    { label: "API", color: COLORS.green, items: [
      { slug: "nestjs", hex: "E0234E", name: "NestJS", sub: "REST API" },
      { slug: "postgresql", hex: "4169E1", name: "PostgreSQL 17", sub: "Drizzle ORM" },
      { slug: "jsonwebtokens", hex: "2a3d34", name: "JWT Auth", sub: "Access · Refresh" },
    ]},
    { label: "WORKER", color: COLORS.blue, items: [
      { slug: "redis", hex: "FF4438", name: "BullMQ + Redis", sub: "4 job queues" },
      { slug: undefined, name: "Worker", sub: "Background processor", icon: <IconGear size={52} color={COLORS.blue} /> },
      { slug: "python", hex: "3776AB", name: "Prophet", sub: "Forecast µ-service" },
    ]},
    { label: "DATA", color: COLORS.purple, items: [
      { slug: undefined, name: "OpenDOSM", sub: "Gov PriceCatcher data", icon: <IconBuilding size={52} color={COLORS.purple} /> },
      { slug: undefined, name: "Supermarket Websites", sub: "Retailer scraper", icon: <IconCart size={52} color={COLORS.pink} /> },
      { slug: "googlemaps", hex: "34A853", name: "Google Places", sub: "Store geocoding" },
    ]},
  ];

  // Pipeline (accurate)
  const PIPE = [
    { name: "Data Sources", sub: "OpenDOSM PriceCatcher + Jaya Grocer", color: COLORS.purple, icon: <IconBuilding size={96} color={COLORS.purple} />, slug: undefined as string | undefined, hex: "" },
    { name: "BullMQ + Redis", sub: "Import · Ingestion · Forecast · Alert", color: COLORS.red, icon: null, slug: "redis", hex: "FF4438" },
    { name: "PostgreSQL 17", sub: "Normalized price store", color: COLORS.blue, icon: null, slug: "postgresql", hex: "4169E1" },
    { name: "Prophet", sub: "Python forecast service", color: COLORS.green, icon: null, slug: "python", hex: "3776AB" },
    { name: "NestJS API", sub: "Serves mobile + web", color: COLORS.orange, icon: null, slug: "nestjs", hex: "E0234E" },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />

      {/* ═══ A1 — SYSTEM MAP ═══ */}
      <AbsoluteFill style={{ opacity: a1 }}>
        <div style={{ position: "absolute", top: 56, left: 0, right: 0, textAlign: "center", opacity: a1Title, fontFamily: bebas, fontSize: 76, color: COLORS.text, letterSpacing: "0.03em" }}>
          Six Modules. <span style={{ color: COLORS.orange }}>One Integrated System.</span>
        </div>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          {MODULES.map((m, i) => {
            const rad = (m.ang * Math.PI) / 180;
            const x = CX + R * Math.cos(rad), y = CY + R * Math.sin(rad);
            const len = Math.hypot(x - CX, y - CY);
            const start = 140 + i * 40;
            const draw = fadeIn(frame, start, start + 28);
            return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke={m.color} strokeWidth={3} opacity={0.5} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />;
          })}
        </svg>
        <div style={{ position: "absolute", left: CX - 110, top: CY - 110, width: 220, height: 220, opacity: hubOp, transform: `scale(${hubScale})` }}>
          <div style={{ width: 220, height: 220, borderRadius: "50%", backgroundColor: COLORS.orange, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: `0 0 60px ${COLORS.orange}55` }}>
            <span style={{ fontFamily: bebas, fontSize: 48, color: "#fff", lineHeight: 0.9, textAlign: "center" }}>VALUE<br />TRACK</span>
          </div>
        </div>
        {MODULES.map((m, i) => {
          const rad = (m.ang * Math.PI) / 180;
          const x = CX + R * Math.cos(rad), y = CY + R * Math.sin(rad);
          const start = 160 + i * 40;
          const op = fadeIn(frame, start + 20, start + 50);
          const sc = spring({ frame: frame - start - 20, fps, config: { damping: 13, stiffness: 200 }, from: 0.3, to: 1 });
          const Ico = m.icon;
          return (
            <div key={i} style={{ position: "absolute", left: x - 120, top: y - 78, width: 240, opacity: op, transform: `scale(${sc})`, backgroundColor: COLORS.card, border: `3px solid ${m.color}`, borderRadius: 18, padding: "22px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, boxShadow: `0 12px 30px ${m.color}22` }}>
              <Ico size={52} color={m.color} />
              <span style={{ fontFamily: bebas, fontSize: 34, color: COLORS.text, letterSpacing: "0.02em", textAlign: "center", lineHeight: 1 }}>{m.name}</span>
            </div>
          );
        })}
      </AbsoluteFill>

      {/* ═══ A2/A3/A4 — MODULE DETAILS (2 per scene) ═══ */}
      {[{ op: a2, idx: [0, 1], n: "1", base: 480 }, { op: a3, idx: [2, 3], n: "2", base: 870 }, { op: a4, idx: [4, 5], n: "3", base: 1260 }].map((sc) => (
        <AbsoluteFill key={sc.n} style={{ opacity: sc.op, flexDirection: "column", padding: "120px 90px 80px" }}>
          <div style={{ fontFamily: bebas, fontSize: 62, color: COLORS.text, letterSpacing: "0.03em", marginBottom: 50 }}>Inside the Modules <span style={{ color: COLORS.textSoft, fontSize: 38 }}>· {sc.n} of 3</span></div>
          <div style={{ flex: 1, display: "flex", flexDirection: "row", gap: 40, alignItems: "center" }}>
            {sc.idx.map((mi, k) => <ModCard key={mi} m={MODULES[mi]} start={sc.base + 30 + k * 70} />)}
          </div>
        </AbsoluteFill>
      ))}

      {/* ═══ B — ARCHITECTURE ═══ */}
      <AbsoluteFill style={{ opacity: b, flexDirection: "column", padding: "44px 90px" }}>
        <div style={{ opacity: bTitle, fontFamily: bebas, fontSize: 70, color: COLORS.text, letterSpacing: "0.03em", marginBottom: 14, textAlign: "center" }}>
          Production-Grade. <span style={{ color: COLORS.orange }}>Not a Prototype.</span>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {ARCH.map((layer, li) => {
            const start = 1740 + li * 100;
            const op = fadeIn(frame, start, start + 35);
            const x = interpolate(frame, [start, start + 35], [-70, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <React.Fragment key={layer.label}>
                <div style={{ opacity: op, transform: `translateX(${x}px)`, display: "flex", flexDirection: "row", alignItems: "center", gap: 24 }}>
                  <div style={{ width: 160, flexShrink: 0 }}>
                    <span style={{ fontFamily: bebas, fontSize: 34, color: layer.color, letterSpacing: "0.06em" }}>{layer.label}</span>
                    <div style={{ height: 3, width: 54, backgroundColor: layer.color, borderRadius: 2, marginTop: 4 }} />
                  </div>
                  <div style={{ flex: 1, display: "flex", flexDirection: "row", gap: 20 }}>
                    {layer.items.map((it: any) => (
                      <TechCard key={it.name} slug={it.slug} hex={it.hex} fallbackIcon={it.icon} name={it.name} sub={it.sub} brand={layer.color} logoSize={72} />
                    ))}
                  </div>
                </div>
                {li < ARCH.length - 1 && (
                  <div style={{ display: "flex", flexDirection: "row", gap: 24, height: 46, alignItems: "center" }}>
                    <div style={{ width: 160, flexShrink: 0 }} />
                    <div style={{ flex: 1, display: "flex", flexDirection: "row", justifyContent: "space-evenly" }}>
                      {[0, 1, 2].map((k) => <DoubleArrow key={k} opacity={fadeIn(frame, start + 55, start + 100)} />)}
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* ═══ C — PIPELINE (accurate) ═══ */}
      <AbsoluteFill style={{ opacity: c, flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 64 }}>
        <div style={{ opacity: cTitle, fontFamily: bebas, fontSize: 70, color: COLORS.text, letterSpacing: "0.03em" }}>The Automated Data Pipeline</div>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
          {PIPE.map((n, i) => {
            const start = 2820 + i * 130;
            const op = fadeIn(frame, start, start + 30);
            const sc = spring({ frame: frame - start, fps, config: { damping: 13, stiffness: 190 }, from: 0.4, to: 1 });
            return (
              <React.Fragment key={n.name}>
                <div style={{ opacity: op, transform: `scale(${sc})`, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: 230 }}>
                  <div style={{ width: 172, height: 172, borderRadius: 36, backgroundColor: COLORS.card, border: `3px solid ${n.color}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 16px 40px ${n.color}26` }}>
                    {n.slug ? <TechLogo slug={n.slug} hex={n.hex} size={96} /> : n.icon}
                  </div>
                  <span style={{ fontFamily: bebas, fontSize: 38, color: COLORS.text, letterSpacing: "0.02em", textAlign: "center", lineHeight: 1 }}>{n.name}</span>
                  <span style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 500, textAlign: "center", maxWidth: 220, lineHeight: 1.3 }}>{n.sub}</span>
                </div>
                {i < PIPE.length - 1 && (
                  <div style={{ marginTop: -64 }}><PipeArrow opacity={fadeIn(frame, start + 70, start + 110)} frame={frame} /></div>
                )}
              </React.Fragment>
            );
          })}
        </div>
        <div style={{ opacity: zeroOp, textAlign: "center" }}>
          <div style={{ fontFamily: bebas, fontSize: 62, color: COLORS.text, letterSpacing: "0.04em" }}>Zero manual intervention. <span style={{ color: COLORS.orange }}>Fully automated.</span></div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
