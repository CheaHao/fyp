import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { CountUp } from "../components/CountUp";
import { IconCheck, IconUser, IconGear, IconTag, IconBuilding, IconMoney, IconChart, IconGlobe, IconDatabase, IconBrain } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const prog = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

// Timing (3600=120s): B1 0-540 · B2 510-1140 · B3 1110-1740 · B4ov 1710-2040 (+2s hold) · B4ind 2040-3000 (4×240) · B5 3000-3600 (3×200)
const REV = [
  { label: "Subscriptions", figure: 49900, color: COLORS.orange, icon: IconTag, math: "1M users × 1% × RM 4.99", note: "Recurring income from Premium." },
  { label: "In-App Ads", figure: 25000, color: COLORS.blue, icon: IconChart, math: "1M views × RM 25 CPM", note: "Purchase-intent ad space — 5× social media value." },
  { label: "Gov Partnership", figure: 20000, color: COLORS.pink, icon: IconBuilding, math: "RM 500K–1M / year", note: "Official SARA / MyKasih guidance layer." },
  { label: "B2B Analytics", figure: 6000, color: COLORS.green, icon: IconDatabase, math: "RM 2 / 1K users × 3 clients", note: "Basket insight for retailers & brands." },
];
const REV_TOTAL = REV.reduce((a, r) => a + r.figure, 0);
const BAR_MAX = 110000;

const BMC = [
  { t: "Key Partners", icon: IconBuilding, items: ["AEON · Lotus's · Mydin", "KPDNHEP · MyKasih", "OpenDOSM · AWS"] },
  { t: "Key Activities", icon: IconGear, items: ["Daily data ingestion", "Prophet ML training", "App development"] },
  { t: "Value Proposition", icon: IconTag, hero: true, items: ["Save money", "Maximize gov aid", "Spend smarter with data"] },
  { t: "Customer Relationships", icon: IconUser, items: ["Self-service app", "Automated alerts", "B2B accounts"] },
  { t: "Customer Segments", icon: IconUser, items: ["B40 households", "SARA / MyKasih recipients", "Nestlé · Unilever · KPDNHEP"] },
  { t: "Key Resources", icon: IconDatabase, items: ["Price database", "Prophet model", "Mobile + web apps"] },
  { t: "Channels", icon: IconGlobe, items: ["App Store · Google Play", "Web · Gov portal", "Social media"] },
  { t: "Cost Structure", icon: IconMoney, items: ["Cloud (AWS)", "Engineering", "ML compute · Marketing"] },
  { t: "Revenue Streams", icon: IconChart, items: ["Subscriptions", "In-app ads", "Gov contract", "B2B analytics"] },
];

const MOATS = [
  { num: "01", title: "Data Flywheel", tag: "Compounds over time", desc: "More users → more data → smarter recommendations → more users.", graphic: "flywheel" },
  { num: "02", title: "ML Pipeline Depth", tag: "Years of dual-source data", desc: "Trained on government CPI + live retail prices a newcomer can't fake.", graphic: "merge" },
  { num: "03", title: "Architecture Scale", tag: "Region-ready", desc: "One spider adds a retailer. Same code scales across ASEAN.", graphic: "globe" },
];

// ── Opportunity angle card ───────────────────────────────────────────────────
const OppCard: React.FC<{ big: string; label: string; unlock: string; color: string; icon: React.ReactNode; op: number; y: number }> = ({ big, label, unlock, color, icon, op, y }) => (
  <div style={{ flex: 1, opacity: op, transform: `translateY(${y}px)`, backgroundColor: COLORS.card, borderRadius: 14, padding: "36px 36px", display: "flex", flexDirection: "column", gap: 14, boxShadow: "0 18px 44px rgba(0,0,0,0.1)", borderTop: `6px solid ${color}` }}>
    <div style={{ color }}>{icon}</div>
    <div style={{ fontFamily: bebas, fontSize: 84, color, lineHeight: 0.9 }}>{big}</div>
    <div style={{ fontFamily: inter, fontSize: 27, color: COLORS.text, fontWeight: 600, lineHeight: 1.3 }}>{label}</div>
    <div style={{ marginTop: 10, paddingTop: 18, borderTop: "1px solid rgba(0,0,0,0.1)", display: "flex", alignItems: "center", gap: 8, fontFamily: inter, fontSize: 21, color: COLORS.textSoft, fontWeight: 600 }}>
      <span style={{ color }}>→</span> {unlock}
    </div>
  </div>
);

// ── Moat mini graphic ────────────────────────────────────────────────────────
const MoatGraphic: React.FC<{ kind: string; color: string }> = ({ kind, color }) => {
  if (kind === "flywheel") {
    return (
      <svg width={150} height={150} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="34" fill="none" stroke={color} strokeWidth="6" strokeDasharray="160 40" strokeLinecap="round" />
        <path d="M78 38 l6 -10 l-12 -2 z" fill={color} />
        {[0, 120, 240].map((a) => (<circle key={a} cx={50 + 34 * Math.cos((a * Math.PI) / 180)} cy={50 + 34 * Math.sin((a * Math.PI) / 180)} r="6" fill={color} />))}
      </svg>
    );
  }
  if (kind === "merge") {
    return (
      <svg width={170} height={150} viewBox="0 0 110 100">
        <rect x="6" y="14" width="34" height="26" rx="5" fill="none" stroke={color} strokeWidth="4" />
        <rect x="6" y="58" width="34" height="26" rx="5" fill="none" stroke={color} strokeWidth="4" />
        <path d="M40 27 C65 27 60 50 80 50" fill="none" stroke={color} strokeWidth="4" />
        <path d="M40 71 C65 71 60 50 80 50" fill="none" stroke={color} strokeWidth="4" />
        <circle cx="90" cy="50" r="14" fill={color} />
      </svg>
    );
  }
  return (
    <svg width={150} height={150} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="34" fill="none" stroke={color} strokeWidth="4" />
      <path d="M16 50 h68 M50 16 c14 12 14 56 0 68 M50 16 c-14 12 -14 56 0 68" fill="none" stroke={color} strokeWidth="3" />
      {[[35, 30], [62, 42], [45, 66]].map(([x, y], i) => (<circle key={i} cx={x} cy={y} r="5" fill={color} />))}
    </svg>
  );
};

const RevScene: React.FC<{ r: typeof REV[number]; start: number; opacity: number }> = ({ r, start, opacity }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const circScale = spring({ frame: frame - start, fps, config: { damping: 13, stiffness: 180 }, from: 0.5, to: 1 });
  const txtOp = fadeIn(frame, start + 25, start + 60);
  const Ico = r.icon;
  return (
    <AbsoluteFill style={{ opacity, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 90 }}>
      <div style={{ transform: `scale(${circScale})`, width: 400, height: 400, borderRadius: "50%", backgroundColor: COLORS.card, border: `5px solid ${r.color}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, boxShadow: `0 30px 70px ${r.color}26` }}>
        <Ico size={96} color={r.color} strokeWidth={1.4} />
        <div style={{ fontFamily: bebas, fontSize: 76, color: r.color, lineHeight: 1 }}>RM {r.figure.toLocaleString()}</div>
        <div style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 600, letterSpacing: "0.06em" }}>PER MONTH</div>
      </div>
      <div style={{ width: 640, opacity: txtOp }}>
        <div style={{ fontFamily: inter, fontSize: 24, color: r.color, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 8 }}>Revenue Stream</div>
        <div style={{ fontFamily: bebas, fontSize: 104, color: COLORS.text, letterSpacing: "0.01em", lineHeight: 0.95, marginBottom: 26 }}>{r.label}</div>
        <div style={{ display: "inline-block", backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "16px 28px", fontFamily: inter, fontSize: 30, color: COLORS.text, fontWeight: 700, boxShadow: "0 8px 24px rgba(0,0,0,0.1)", marginBottom: 20 }}>{r.math}</div>
        <div style={{ fontFamily: inter, fontSize: 30, color: COLORS.textSoft, fontWeight: 500, lineHeight: 1.5 }}>{r.note}</div>
      </div>
    </AbsoluteFill>
  );
};

const MoatScene: React.FC<{ m: typeof MOATS[number]; start: number; opacity: number }> = ({ m, start, opacity }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const gScale = spring({ frame: frame - start, fps, config: { damping: 13, stiffness: 180 }, from: 0.5, to: 1 });
  const txtOp = fadeIn(frame, start + 25, start + 60);
  return (
    <AbsoluteFill style={{ opacity, justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
      <div style={{ transform: `scale(${gScale})`, width: 200, height: 200, borderRadius: 36, backgroundColor: `${COLORS.orange}12`, border: `3px solid ${COLORS.orange}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 30 }}>
        <MoatGraphic kind={m.graphic} color={COLORS.orange} />
      </div>
      <div style={{ opacity: txtOp, textAlign: "center", maxWidth: 1100 }}>
        <div style={{ fontFamily: inter, fontSize: 24, color: COLORS.orange, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10 }}>{m.tag}</div>
        <div style={{ fontFamily: bebas, fontSize: 110, color: COLORS.text, letterSpacing: "0.01em", lineHeight: 0.95, marginBottom: 24 }}>{m.title}</div>
        <div style={{ fontFamily: inter, fontSize: 38, color: COLORS.textSoft, fontWeight: 500, lineHeight: 1.45 }}>{m.desc}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Section08Entrepreneurship: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const b1 = fade(frame, 0, 30, 510, 540);
  const b2 = fade(frame, 510, 540, 1110, 1140);
  const b3 = fade(frame, 1110, 1140, 1710, 1740);
  const b4 = fade(frame, 1710, 1740, 2010, 2040);
  const b1Title = fadeIn(frame, 30, 70);

  const b2Title = fadeIn(frame, 540, 580);
  const cardsOp = fadeIn(frame, 620, 680);

  const b3Title = fadeIn(frame, 1140, 1180);

  const ovTitle = fadeIn(frame, 1740, 1780);
  const barProg = prog(frame, 1780, 1950);

  const revWindows = REV.map((_, i) => { const s = 2040 + i * 240; return { start: s, op: fade(frame, s, s + 30, s + 210, s + 240) }; });
  const moatWindows = MOATS.map((_, i) => { const s = 3000 + i * 200; return { start: s, op: fade(frame, s, s + 30, s + 170, s + 200) }; });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />

      {/* ═══ B1 — OPPORTUNITY (3 angles) ═══ */}
      <AbsoluteFill style={{ opacity: b1, flexDirection: "column", justifyContent: "center", padding: "60px 90px" }}>
        <div style={{ opacity: b1Title, fontFamily: bebas, fontSize: 84, color: COLORS.text, letterSpacing: "0.03em", marginBottom: 12 }}>The Opportunity — <span style={{ color: COLORS.orange }}>from every angle.</span></div>
        <div style={{ fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 500, marginBottom: 36, opacity: b1Title }}>Demand, market, and government — three doors to revenue.</div>
        <div style={{ display: "flex", flexDirection: "row", gap: 32 }}>
          <OppCard big="77%" label="already compare grocery prices" unlock="Ready demand → subscriptions" color={COLORS.orange} icon={<IconUser size={48} color={COLORS.orange} />} op={fadeIn(frame, 110, 150)} y={interpolate(frame, [110, 150], [60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
          <OppCard big="US$18.6B" label="grocery market by 2028 (+28%)" unlock="Big market → B2B & ads" color={COLORS.blue} icon={<IconChart size={48} color={COLORS.blue} />} op={fadeIn(frame, 190, 230)} y={interpolate(frame, [190, 230], [60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
          <OppCard big="RM 15B" label="government aid every year" unlock="Gov channel → B2G contract" color={COLORS.pink} icon={<IconBuilding size={48} color={COLORS.pink} />} op={fadeIn(frame, 270, 310)} y={interpolate(frame, [270, 310], [60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
        </div>
      </AbsoluteFill>

      {/* ═══ B2 — PRICING (trimmed) ═══ */}
      <AbsoluteFill style={{ opacity: b2, flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 36, padding: "40px 90px" }}>
        <div style={{ opacity: b2Title, fontFamily: bebas, fontSize: 84, color: COLORS.text, letterSpacing: "0.03em", textAlign: "center" }}>What <span style={{ color: COLORS.orange }}>RM 4.99 / month</span> unlocks</div>
        <div style={{ display: "flex", gap: 40, opacity: cardsOp, alignItems: "stretch" }}>
          <div style={{ width: 360, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "36px 40px", boxShadow: "0 16px 40px rgba(0,0,0,0.08)", display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
            <div style={{ fontFamily: inter, fontSize: 24, color: COLORS.textSoft, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>Free</div>
            <div style={{ fontFamily: bebas, fontSize: 90, color: COLORS.text, lineHeight: 1 }}>RM 0</div>
            <div style={{ fontFamily: inter, fontSize: 24, color: COLORS.textSoft, fontWeight: 500 }}>Price comparison only.</div>
          </div>
          <div style={{ width: 560, backgroundColor: COLORS.card, borderRadius: 14, padding: "36px 44px", border: `3px solid ${COLORS.orange}`, boxShadow: `0 24px 60px ${COLORS.orange}2e`, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontFamily: bebas, fontSize: 90, color: COLORS.orange, lineHeight: 1 }}>RM 4.99</span>
              <span style={{ fontFamily: inter, fontSize: 26, color: COLORS.textSoft }}>/mo</span>
            </div>
            {["ML price predictions", "Smart basket", "Full aid planner", "Spending analytics"].map((f) => (
              <div key={f} style={{ display: "flex", alignItems: "center", gap: 14 }}><IconCheck size={28} color={COLORS.orange} strokeWidth={2.5} /><span style={{ fontFamily: inter, fontSize: 32, color: COLORS.text, fontWeight: 600 }}>{f}</span></div>
            ))}
          </div>
        </div>
        <div style={{ opacity: cardsOp, fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 500 }}>Less than a Starbucks — saves RM 50–100 a month.</div>
      </AbsoluteFill>

      {/* ═══ B3 — BMC (bullets, bigger) ═══ */}
      <AbsoluteFill style={{ opacity: b3, flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "30px 64px", gap: 14 }}>
        <div style={{ opacity: b3Title, fontFamily: bebas, fontSize: 64, color: COLORS.text, letterSpacing: "0.03em" }}>Business Model Canvas</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gridAutoRows: "1fr", gap: 12, width: "100%", height: 620 }}>
          {BMC.map((blk, i) => {
            const cs = 1180 + i * 45;
            const op = fadeIn(frame, cs, cs + 30);
            const cy = spring({ frame: frame - cs, fps, config: { damping: 16, stiffness: 180 }, from: 28, to: 0 });
            const Ico = blk.icon;
            const span: React.CSSProperties = blk.t === "Value Proposition" ? { gridRow: "span 2" } : blk.t === "Cost Structure" ? { gridColumn: "span 2" } : blk.t === "Revenue Streams" ? { gridColumn: "span 3" } : {};
            const wide = blk.t === "Cost Structure" || blk.t === "Revenue Streams";
            return (
              <div key={blk.t} style={{ ...span, opacity: op, transform: `translateY(${cy}px)`, backgroundColor: COLORS.card, border: blk.hero ? `3px solid ${COLORS.orange}` : `1px solid ${COLORS.border}`, borderRadius: 14, padding: "16px 20px", display: "flex", flexDirection: "column", gap: 10, boxShadow: "0 8px 22px rgba(0,0,0,0.3)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Ico size={26} color={blk.hero ? COLORS.orange : COLORS.text} />
                  <span style={{ fontFamily: bebas, fontSize: 26, color: blk.hero ? COLORS.orange : COLORS.text, letterSpacing: "0.03em" }}>{blk.t}</span>
                </div>
                <div style={{ display: "flex", flexDirection: wide ? "row" : "column", flexWrap: "wrap", gap: wide ? "6px 24px" : 7 }}>
                  {blk.items.map((it) => (
                    <div key={it} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ width: 6, height: 6, borderRadius: 999, backgroundColor: blk.hero ? COLORS.orange : COLORS.textSoft, flexShrink: 0 }} />
                      <span style={{ fontFamily: inter, fontSize: 19, color: COLORS.text, fontWeight: 500 }}>{it}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* ═══ B4 — REVENUE OVERVIEW ═══ */}
      <AbsoluteFill style={{ opacity: b4, flexDirection: "row", alignItems: "center", padding: "0 110px" }}>
        <div style={{ width: 420, display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
          <div style={{ height: 460, width: 170, display: "flex", flexDirection: "column-reverse", borderRadius: 14, overflow: "hidden", backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, boxShadow: "0 12px 30px rgba(0,0,0,0.08)" }}>
            {REV.map((r, i) => { const reveal = interpolate(barProg, [i / REV.length, (i + 1) / REV.length], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }); return <div key={r.label} style={{ height: (r.figure / BAR_MAX) * 460 * reveal, backgroundColor: r.color, width: "100%" }} />; })}
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontFamily: inter, fontSize: 18, color: COLORS.textSoft, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase" }}>Monthly recurring revenue</div>
            <div style={{ fontFamily: bebas, fontSize: 76, color: COLORS.orange, lineHeight: 1 }}><CountUp to={REV_TOTAL} from={0} startFrame={1780} durationInFrames={170} prefix="RM " /></div>
          </div>
        </div>
        <div style={{ flex: 1, paddingLeft: 80 }}>
          <div style={{ opacity: ovTitle, fontFamily: bebas, fontSize: 76, color: COLORS.text, letterSpacing: "0.03em", marginBottom: 34 }}>Four Revenue Streams.</div>
          {REV.map((r, i) => {
            const op = fadeIn(frame, 1780 + i * 45, 1780 + i * 45 + 35);
            return (
              <div key={r.label} style={{ opacity: op, display: "flex", alignItems: "center", gap: 20, marginBottom: 22 }}>
                <div style={{ width: 18, height: 50, borderRadius: 5, backgroundColor: r.color, flexShrink: 0 }} />
                <div style={{ flex: 1, fontFamily: bebas, fontSize: 42, color: COLORS.text, letterSpacing: "0.02em" }}>{r.label}</div>
                <div style={{ fontFamily: bebas, fontSize: 48, color: r.color }}>RM {r.figure.toLocaleString()}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* ═══ B4 individual revenue scenes ═══ */}
      {REV.map((r, i) => <RevScene key={r.label} r={r} start={revWindows[i].start} opacity={revWindows[i].op} />)}

      {/* ═══ B5 — moats ═══ */}
      <AbsoluteFill style={{ opacity: fade(frame, 2970, 3000, 3060, 3100), justifyContent: "flex-start", alignItems: "center", paddingTop: 70 }}>
        <div style={{ fontFamily: bebas, fontSize: 60, color: COLORS.text, letterSpacing: "0.03em" }}>Why Can't Someone Just Copy This?</div>
      </AbsoluteFill>
      {MOATS.map((m, i) => <MoatScene key={m.num} m={m} start={moatWindows[i].start} opacity={moatWindows[i].op} />)}
    </AbsoluteFill>
  );
};
