import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { IconClock, IconMoney, IconCalendar, IconBuilding, IconChart } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const BENEFITS = [
  { icon: IconClock, accent: COLORS.orange, title: "Saves Time", stat: "3 stores · 1 search", desc: "One search returns live prices across Aeon, Lotus's and Mydin — instantly." },
  { icon: IconMoney, accent: COLORS.green, title: "Saves Money", stat: "RM 50–100 / month", desc: "The smart basket finds the cheapest store for your entire cart — not just single items." },
  { icon: IconCalendar, accent: COLORS.blue, title: "Smarter Planning", stat: "Buy now · or wait", desc: "Prophet ML predictions tell you where the price is heading before you spend." },
  { icon: IconBuilding, accent: COLORS.pink, title: "Maximizes Aid", stat: "Every ringgit", desc: "SARA & MyKasih recipients get a balance-aware plan that stretches every ringgit." },
  { icon: IconChart, accent: COLORS.purple, title: "Post-Purchase Intelligence", stat: "First in Malaysia", desc: "The first grocery spending analytics tool — see what you spent, learn how to spend less." },
];

const SPOT = 210;

const Spotlight: React.FC<{ index: number }> = ({ index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = index * SPOT;
  const op = fade(frame, start, start + 25, start + SPOT - 25, start + SPOT);
  const b = BENEFITS[index];
  const Ico = b.icon;
  const iconScale = spring({ frame: frame - start - 5, fps, config: { damping: 12, stiffness: 200 }, from: 0.3, to: 1 });
  const ringScale = spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 160 }, from: 0.6, to: 1 });
  const titleOp = fadeIn(frame, start + 30, start + 65);
  const titleX = interpolate(frame, [start + 30, start + 65], [40, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const statOp = fadeIn(frame, start + 55, start + 90);
  const descOp = fadeIn(frame, start + 80, start + 120);

  return (
    <AbsoluteFill style={{ opacity: op, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 80, paddingLeft: 130, paddingRight: 130 }}>
      <div style={{ transform: `scale(${ringScale})`, width: 360, height: 360, borderRadius: "50%", backgroundColor: COLORS.card, border: `4px solid ${b.accent}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: `0 30px 70px ${b.accent}26` }}>
        <div style={{ transform: `scale(${iconScale})`, color: b.accent }}><Ico size={170} color={b.accent} strokeWidth={1.4} /></div>
      </div>
      <div style={{ flex: 1, maxWidth: 760 }}>
        <div style={{ opacity: titleOp, transform: `translateX(${titleX}px)`, fontFamily: bebas, fontSize: 110, color: COLORS.text, letterSpacing: "0.01em", lineHeight: 0.92 }}>{b.title}</div>
        <div style={{ opacity: statOp, display: "inline-block", marginTop: 18, marginBottom: 20, backgroundColor: b.accent, color: "#fff", fontFamily: inter, fontSize: 28, fontWeight: 700, padding: "8px 26px", borderRadius: 999 }}>{b.stat}</div>
        <div style={{ opacity: descOp, fontFamily: inter, fontSize: 36, color: COLORS.text, fontWeight: 500, lineHeight: 1.5 }}>{b.desc}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Section07Impact: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerOp = fadeIn(frame, 20, 60);
  const headerY = spring({ frame: frame - 20, fps, config: { damping: 16, stiffness: 160 }, from: 24, to: 0 });
  const sdgTitleY = spring({ frame: frame - 1380, fps, config: { damping: 16, stiffness: 160 }, from: 24, to: 0 });
  const activeIdx = Math.min(BENEFITS.length - 1, Math.floor(frame / SPOT));
  const uatStart = BENEFITS.length * SPOT; // 1050
  const uat = fade(frame, uatStart, uatStart + 40, 1300, 1350);
  const uatScoreScale = spring({ frame: frame - uatStart - 20, fps, config: { damping: 12, stiffness: 180 }, from: 0.5, to: 1 });
  const showUAT = frame >= uatStart;

  // Part B — SDG
  const partB = fade(frame, 1350, 1410, 2640, 2700);
  const sdgTitleOp = fadeIn(frame, 1380, 1420);
  const sdg1 = fade(frame, 1440, 1500, 1800, 1860);
  const sdg1Scale = spring({ frame: frame - 1440, fps, config: { damping: 13, stiffness: 150 }, from: 0.82, to: 1 });
  const sdg1Y = spring({ frame: frame - 1440, fps, config: { damping: 15, stiffness: 150 }, from: 40, to: 0 });
  const sdg2 = fade(frame, 1860, 1920, 2220, 2280);
  const sdg2Scale = spring({ frame: frame - 1860, fps, config: { damping: 13, stiffness: 150 }, from: 0.82, to: 1 });
  const sdg2Y = spring({ frame: frame - 1860, fps, config: { damping: 15, stiffness: 150 }, from: 40, to: 0 });
  const both = fadeIn(frame, 2280, 2340);
  const closing = fadeIn(frame, 2400, 2460);

  const partAOpacity = fade(frame, 0, 30, 1320, 1380);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>

      {/* ═══ PART A — BENEFITS ═══ */}
      <AbsoluteFill style={{ opacity: partAOpacity }}>
        <div style={{ position: "absolute", top: 56, left: 0, right: 0, textAlign: "center", opacity: headerOp, transform: `translateY(${headerY}px)`, fontFamily: bebas, fontSize: 60, color: COLORS.text, letterSpacing: "0.04em" }}>What This Changes.</div>

        {!showUAT && BENEFITS.map((_, i) => <Spotlight key={i} index={i} />)}

        {showUAT && (
          <AbsoluteFill style={{ opacity: uat, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 90 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontFamily: inter, fontSize: 28, color: COLORS.textSoft, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>Tested with real users</div>
              <div style={{ transform: `scale(${uatScoreScale})`, transformOrigin: "left center", fontFamily: bebas, fontSize: 280, color: COLORS.orange, lineHeight: 0.85 }}>4.4<span style={{ fontSize: 130, color: COLORS.text }}>/5</span></div>
              <div style={{ fontFamily: inter, fontSize: 36, color: COLORS.text, fontWeight: 500 }}>92% rated features 4 or 5 out of 5</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <Img src={staticFile("assets/image56.png")} style={{ width: 600, borderRadius: 18, boxShadow: "0 16px 44px rgba(0,0,0,0.4)" }} />
              <Img src={staticFile("assets/image57.png")} style={{ width: 600, borderRadius: 18, boxShadow: "0 16px 44px rgba(0,0,0,0.4)" }} />
            </div>
          </AbsoluteFill>
        )}

        {!showUAT && (
          <div style={{ position: "absolute", bottom: 60, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 14 }}>
            {BENEFITS.map((b, i) => (<div key={i} style={{ width: i === activeIdx ? 44 : 12, height: 12, borderRadius: 999, backgroundColor: i === activeIdx ? b.accent : "rgba(0,0,0,0.4)" }} />))}
          </div>
        )}
      </AbsoluteFill>

      {/* ═══ PART B — SDG ═══ */}
      <AbsoluteFill style={{ opacity: partB }}>
        <div style={{ position: "absolute", top: 64, left: 0, right: 0, textAlign: "center", opacity: sdgTitleOp, transform: `translateY(${sdgTitleY}px)`, fontFamily: bebas, fontSize: 76, color: COLORS.text, letterSpacing: "0.03em" }}>Beyond the App.</div>

        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 130, paddingLeft: 110, paddingRight: 110 }}>
          {/* SDG 1 */}
          <div style={{ position: "absolute", opacity: sdg1, transform: `translateY(${sdg1Y}px) scale(${sdg1Scale})`, display: "flex", flexDirection: "row", alignItems: "center", gap: 60, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: "50px 60px", width: 1220, boxShadow: "0 24px 60px rgba(0,0,0,0.4)" }}>
            <Img src={staticFile("assets/image184.png")} style={{ width: 240, height: 240, borderRadius: 18, flexShrink: 0 }} />
            <div>
              <div style={{ fontFamily: bebas, fontSize: 36, color: COLORS.orange, letterSpacing: "0.08em", marginBottom: 10 }}>SDG 1 — NO POVERTY</div>
              <div style={{ fontFamily: inter, fontSize: 30, color: COLORS.text, fontWeight: 300, lineHeight: 1.55 }}>Millions of Malaysians receive SARA and MyKasih aid every year. ValueTrack is the first platform that tells them how to spend it wisely — stretching every ringgit of government support.</div>
            </div>
          </div>
          {/* SDG 2 */}
          <div style={{ position: "absolute", opacity: sdg2, transform: `translateY(${sdg2Y}px) scale(${sdg2Scale})`, display: "flex", flexDirection: "row", alignItems: "center", gap: 60, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: "50px 60px", width: 1220, boxShadow: "0 24px 60px rgba(0,0,0,0.4)" }}>
            <Img src={staticFile("assets/image90.png")} style={{ width: 240, height: 240, borderRadius: 18, flexShrink: 0 }} />
            <div>
              <div style={{ fontFamily: bebas, fontSize: 36, color: COLORS.green, letterSpacing: "0.08em", marginBottom: 10 }}>SDG 2 — ZERO HUNGER</div>
              <div style={{ fontFamily: inter, fontSize: 30, color: COLORS.text, fontWeight: 300, lineHeight: 1.55 }}>When essential food prices rise, low-income families feel it first. ValueTrack surfaces the best price for every essential item across all supported supermarkets.</div>
            </div>
          </div>
          {/* Both + closing */}
          <div style={{ position: "absolute", opacity: both, display: "flex", flexDirection: "column", alignItems: "center", gap: 40 }}>
            <div style={{ display: "flex", flexDirection: "row", gap: 36 }}>
              {[{ src: "assets/image184.png", label: "SDG 1 — No Poverty", color: COLORS.orange }, { src: "assets/image90.png", label: "SDG 2 — Zero Hunger", color: COLORS.green }].map((s) => (
                <div key={s.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 18, padding: "32px 48px", boxShadow: "0 16px 40px rgba(0,0,0,0.4)" }}>
                  <Img src={staticFile(s.src)} style={{ width: 150, height: 150, borderRadius: 14 }} />
                  <span style={{ fontFamily: bebas, fontSize: 28, color: s.color, letterSpacing: "0.06em" }}>{s.label}</span>
                </div>
              ))}
            </div>
            <div style={{ opacity: closing, textAlign: "center" }}>
              <div style={{ fontFamily: bebas, fontSize: 56, color: COLORS.text, letterSpacing: "0.03em" }}>Two global goals. <span style={{ color: COLORS.orange }}>One Malaysian platform.</span></div>
              <div style={{ fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 300, marginTop: 10 }}>Built by a student. Deployed and working.</div>
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
