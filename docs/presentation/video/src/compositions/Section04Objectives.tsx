import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { ForecastChart, Donut, TrendLine, IconTag, IconBuilding, IconChart } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const prog = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const ACCENTS = [COLORS.orange, COLORS.green, COLORS.blue];

// ── Aid Smart Guide illustration (balance-aware allocation) ──────────────────
const AidIllustration: React.FC<{ progress: number }> = ({ progress }) => {
  const items = [
    { label: "Rice 10kg", amt: 45, color: "#2e9e6b" },
    { label: "Cooking Oil", amt: 30, color: "#3fae79" },
    { label: "Flour & Sugar", amt: 25, color: "#54bd88" },
    { label: "Eggs & Dairy", amt: 50, color: "#74cda0" },
    { label: "Remaining", amt: 50, color: "rgba(0,0,0,0.12)" },
  ];
  const total = 200;
  return (
    <div style={{ width: 660, display: "flex", flexDirection: "column", gap: 26 }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase" }}>SARA Balance</div>
        <div style={{ fontFamily: bebas, fontSize: 86, color: COLORS.green, lineHeight: 1 }}>RM 200.00</div>
      </div>
      {/* allocation bar */}
      <div style={{ display: "flex", width: "100%", height: 46, borderRadius: 12, overflow: "hidden", border: "1px solid rgba(0,0,0,0.1)" }}>
        {items.map((it, i) => {
          const reveal = interpolate(progress, [i * 0.14, i * 0.14 + 0.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return <div key={it.label} style={{ width: `${(it.amt / total) * 100 * reveal}%`, backgroundColor: it.color }} />;
        })}
      </div>
      {/* item rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.slice(0, 4).map((it, i) => {
          const op = interpolate(progress, [i * 0.14, i * 0.14 + 0.18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={it.label} style={{ opacity: op, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: it.color }} />
                <span style={{ fontFamily: inter, fontSize: 24, color: COLORS.text, fontWeight: 500 }}>{it.label}</span>
              </div>
              <span style={{ fontFamily: inter, fontSize: 24, color: COLORS.text, fontWeight: 700 }}>RM {it.amt.toFixed(2)}</span>
            </div>
          );
        })}
      </div>
      {/* eligible stores */}
      <div style={{ display: "flex", gap: 10, justifyContent: "center", opacity: interpolate(progress, [0.7, 0.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
        {["Lotus's", "AEON", "Mydin"].map((s) => (
          <span key={s} style={{ fontFamily: inter, fontSize: 18, color: COLORS.green, fontWeight: 600, backgroundColor: "rgba(46,158,107,0.12)", borderRadius: 999, padding: "8px 20px" }}>{s}</span>
        ))}
      </div>
    </div>
  );
};

const ObjectiveScene: React.FC<{
  opacity: number; sceneStart: number; num: string; icon: React.ReactNode;
  accent: string; title: string; line: string; children: React.ReactNode;
}> = ({ opacity, sceneStart, num, icon, accent, title, line, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const numScale = spring({ frame: frame - sceneStart - 10, fps, config: { damping: 14, stiffness: 200 }, from: 0.4, to: 1 });
  const numOp = fadeIn(frame, sceneStart + 10, sceneStart + 45);
  const titleOp = fadeIn(frame, sceneStart + 40, sceneStart + 80);
  const titleX = interpolate(frame, [sceneStart + 40, sceneStart + 80], [-40, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lineOp = fadeIn(frame, sceneStart + 90, sceneStart + 130);
  const cardY = spring({ frame: frame - sceneStart - 6, fps, config: { damping: 17, stiffness: 150 }, from: 60, to: 0 });
  const cardOp = fadeIn(frame, sceneStart + 6, sceneStart + 40);

  return (
    <AbsoluteFill style={{ opacity, flexDirection: "row", alignItems: "center" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 110, paddingRight: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, opacity: numOp }}>
          <div style={{ transform: `scale(${numScale})`, color: accent }}>{icon}</div>
          <span style={{ fontFamily: bebas, fontSize: 120, color: accent, lineHeight: 0.8, transform: `scale(${numScale})`, transformOrigin: "left center" }}>{num}</span>
        </div>
        <div style={{ opacity: titleOp, transform: `translateX(${titleX}px)`, fontFamily: bebas, fontSize: 92, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 1, marginTop: 8 }}>{title}</div>
        <div style={{ opacity: lineOp, fontFamily: inter, fontSize: 32, color: COLORS.text, fontWeight: 500, lineHeight: 1.5, marginTop: 24, maxWidth: 580 }}>{line}</div>
      </div>
      <div style={{ width: 880, height: 660, marginRight: 80, opacity: cardOp, transform: `translateY(${cardY}px)`, backgroundColor: COLORS.card, borderRadius: 16, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 70px rgba(0,0,0,0.12)", borderTop: `5px solid ${accent}`, overflow: "hidden" }}>
        {children}
      </div>
    </AbsoluteFill>
  );
};

export const Section04Objectives: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeOp = fadeIn(frame, 10, 50);
  const obj1 = fade(frame, 0, 30, 530, 560);
  const obj2 = fade(frame, 540, 570, 1070, 1100);
  const obj3 = fade(frame, 1080, 1110, 1620, 1650);

  // Obj 3 — analytics text
  const donutP = prog(frame, 1200, 1480);
  const trendP = prog(frame, 1320, 1560);
  const legendBase = 1380;
  const insightOp = fadeIn(frame, 1540, 1590);

  const CATS = [
    { label: "Food", pct: "45%", color: COLORS.blue },
    { label: "Household", pct: "25%", color: COLORS.green },
    { label: "Beverages", pct: "18%", color: COLORS.orange },
    { label: "Other", pct: "12%", color: COLORS.purple },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />
      <div style={{ position: "absolute", top: 48, left: 110, opacity: badgeOp, display: "flex", alignItems: "center", gap: 12, zIndex: 5 }}>
        <div style={{ width: 4, height: 30, backgroundColor: COLORS.orange, borderRadius: 2 }} />
        <span style={{ fontFamily: inter, fontSize: 17, color: COLORS.textSoft, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase" }}>Objectives · Three Gaps, Three Goals</span>
      </div>

      {/* OBJ 1 — Pricing */}
      <ObjectiveScene opacity={obj1} sceneStart={0} num="01" icon={<IconTag size={48} />} accent={ACCENTS[0]} title="Pricing Platform" line="Real-time comparison, 30-day history, and Prophet ML predictions — know what to buy, where, and when.">
        <ForecastChart progress={prog(frame, 120, 480)} width={740} height={420} />
        <div style={{ fontFamily: inter, fontSize: 22, color: COLORS.textSoft, fontWeight: 500, marginTop: 8 }}>30-day history → ML forecast (buy now vs wait)</div>
      </ObjectiveScene>

      {/* OBJ 2 — Aid (real UI) */}
      <ObjectiveScene opacity={obj2} sceneStart={540} num="02" icon={<IconBuilding size={48} />} accent={ACCENTS[1]} title="Aid Smart Guide" line="Built for SARA & MyKasih recipients — balance-aware spending plans that maximize every ringgit.">
        <AidIllustration progress={prog(frame, 660, 1020)} />
      </ObjectiveScene>

      {/* OBJ 3 — Analytics (with text) */}
      <ObjectiveScene opacity={obj3} sceneStart={1080} num="03" icon={<IconChart size={48} />} accent={ACCENTS[2]} title="Spending Analytics" line="Post-purchase insights, category breakdowns, trends and personalized savings. First of its kind in Malaysia.">
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            <Donut progress={donutP} size={270} segments={CATS.map((c) => ({ label: c.label, pct: parseInt(c.pct), color: c.color }))} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px", width: 280, justifyContent: "center" }}>
              {CATS.map((c, i) => {
                const op = fadeIn(frame, legendBase + i * 30, legendBase + i * 30 + 25);
                return (
                  <div key={c.label} style={{ opacity: op, display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 13, height: 13, borderRadius: 3, backgroundColor: c.color }} />
                    <span style={{ fontFamily: inter, fontSize: 18, color: COLORS.text, fontWeight: 500 }}>{c.label} <b>{c.pct}</b></span>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>Monthly trend</span>
            <TrendLine progress={trendP} width={400} height={230} color={COLORS.blue} />
            <div style={{ opacity: insightOp, backgroundColor: COLORS.cardAlt, borderRadius: 14, padding: "18px 22px", maxWidth: 400 }}>
              <span style={{ fontFamily: inter, fontSize: 20, color: COLORS.text, fontWeight: 400, lineHeight: 1.5 }}>
                💡 <b>Insight:</b> You spend most on Food. Comparing across stores could save ~RM 60/month.
              </span>
            </div>
          </div>
        </div>
      </ObjectiveScene>
    </AbsoluteFill>
  );
};
