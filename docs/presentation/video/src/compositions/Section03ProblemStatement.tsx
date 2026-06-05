import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { IconBuilding, IconChart, IconTag } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const RED = "#e8694a";
const GREEN = COLORS.green;

const MissingChip: React.FC<{ label: string; opacity: number }> = ({ label, opacity }) => (
  <div style={{ opacity, display: "flex", alignItems: "center", gap: 18, backgroundColor: RED, borderRadius: 16, padding: "24px 40px", boxShadow: "0 14px 36px rgba(232,105,74,0.35)" }}>
    <span style={{ color: "#fff", fontSize: 38, fontWeight: 800 }}>✕</span>
    <span style={{ fontFamily: inter, fontSize: 34, color: "#fff", fontWeight: 700 }}>{label}</span>
  </div>
);

export const Section03ProblemStatement: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // BEAT 1 — Aid gap
  const b1 = fade(frame, 0, 30, 690, 720);
  const rm15Y = spring({ frame: frame - 50, fps, config: { damping: 13, stiffness: 250, mass: 1 }, from: -160, to: 0 });
  const rm15Op = fadeIn(frame, 50, 90);
  const b1IconOp = fadeIn(frame, 90, 130);
  const b1LabelOp = fadeIn(frame, 170, 210);
  const b1SubOp = fadeIn(frame, 260, 300);
  const myKasihX = spring({ frame: frame - 240, fps, config: { damping: 18, stiffness: 140 }, from: 700, to: 0 });
  const myKasihOp = fadeIn(frame, 240, 290);
  const b1ChipOp = fadeIn(frame, 380, 430);

  // BEAT 2 — Pricing gap
  const b2 = fade(frame, 690, 720, 1380, 1410);
  const b2TitleOp = fadeIn(frame, 720, 770);
  const phoneScale = spring({ frame: frame - 760, fps, config: { damping: 16, stiffness: 180 }, from: 0.8, to: 1 });
  const phoneOp = fadeIn(frame, 760, 810);
  const todayOp = fadeIn(frame, 860, 910);
  const miss1Op = fadeIn(frame, 980, 1030);
  const miss2Op = fadeIn(frame, 1060, 1110);
  const b2PunchOp = fadeIn(frame, 1180, 1230);

  // BEAT 3 — Analytics gap (simplified)
  const b3 = fade(frame, 1380, 1410, 1950, 1980);
  const b3TitleOp = fadeIn(frame, 1410, 1460);
  const cardScale = spring({ frame: frame - 1480, fps, config: { damping: 14, stiffness: 170 }, from: 0.8, to: 1 });
  const cardOp = fadeIn(frame, 1480, 1530);
  const b3PunchOp = fadeIn(frame, 1700, 1760);

  // BEAT 4 — Three gaps
  const b4 = fade(frame, 1950, 1980, 2670, 2700);
  const b4TitleOp = fadeIn(frame, 1980, 2030);
  const b4TitleY = spring({ frame: frame - 1980, fps, config: { damping: 16, stiffness: 160 }, from: 28, to: 0 });
  const gapCardStart = 2070;
  const flip = fadeIn(frame, 2370, 2440);
  const didItScale = spring({ frame: frame - 2470, fps, config: { damping: 11, stiffness: 260, mass: 1.2 }, from: 0, to: 1 });
  const didItOp = fadeIn(frame, 2470, 2510);

  const GAPS = [
    { icon: IconBuilding, name: "Aid", miss: "No spending guidance" },
    { icon: IconTag, name: "Pricing", miss: "No history, no forecast" },
    { icon: IconChart, name: "Analytics", miss: "Never existed anywhere" },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />

      {/* ═══ BEAT 1 — AID GAP ═══ */}
      <AbsoluteFill style={{ opacity: b1, flexDirection: "row" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 120, paddingRight: 60 }}>
          <div style={{ opacity: b1IconOp, marginBottom: 12 }}><IconBuilding size={60} color={GREEN} /></div>
          <div style={{ transform: `translateY(${rm15Y}px)`, opacity: rm15Op }}>
            <div style={{ fontFamily: bebas, fontSize: 180, color: GREEN, lineHeight: 0.85 }}>RM 15 BILLION</div>
          </div>
          <div style={{ opacity: b1LabelOp, fontFamily: inter, fontSize: 38, color: COLORS.text, fontWeight: 600, marginTop: 20, lineHeight: 1.35 }}>
            in government aid for <span style={{ color: COLORS.orange }}>STR and SARA</span> in Budget 2026 alone.
          </div>
          <div style={{ marginTop: 40, alignSelf: "flex-start" }}>
            <MissingChip label="No platform tells them where to spend it wisely" opacity={b1ChipOp} />
          </div>
        </div>
        <div style={{ width: 660, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 18, paddingRight: 50, transform: `translateX(${myKasihX}px)`, opacity: myKasihOp }}>
          <Img src={staticFile("assets/image163.png")} style={{ width: 580 }} />
          <span style={{ fontFamily: inter, fontSize: 22, color: COLORS.textSoft, fontWeight: 600 }}>MyKasih — Malaysia's aid programme</span>
        </div>
      </AbsoluteFill>

      {/* ═══ BEAT 2 — PRICING GAP ═══ */}
      <AbsoluteFill style={{ opacity: b2, flexDirection: "row", alignItems: "center" }}>
        <div style={{ width: 720, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <div style={{ transform: `scale(${phoneScale})`, opacity: phoneOp, width: 400, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 20, padding: 32, boxShadow: "0 40px 90px rgba(0,0,0,0.18)" }}>
            <div style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 500 }}>MAGGI Curry 5×77g</div>
            <div style={{ opacity: todayOp, marginTop: 18, display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontFamily: inter, fontSize: 15, color: COLORS.textFaint, letterSpacing: "0.12em", textTransform: "uppercase" }}>Today's price</span>
              <span style={{ fontFamily: bebas, fontSize: 86, color: COLORS.text, lineHeight: 1 }}>RM 9.90</span>
            </div>
            <div style={{ opacity: miss1Op, marginTop: 24, height: 88, borderRadius: 14, border: `2.5px dashed ${RED}77`, backgroundColor: "rgba(232,105,74,0.06)", display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
              <span style={{ color: RED, fontSize: 28 }}>✕</span><span style={{ fontFamily: inter, fontSize: 24, color: RED, fontWeight: 600 }}>Price History</span>
            </div>
            <div style={{ opacity: miss2Op, marginTop: 14, height: 88, borderRadius: 14, border: `2.5px dashed ${RED}77`, backgroundColor: "rgba(232,105,74,0.06)", display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
              <span style={{ color: RED, fontSize: 28 }}>✕</span><span style={{ fontFamily: inter, fontSize: 24, color: RED, fontWeight: 600 }}>Price Prediction</span>
            </div>
          </div>
        </div>
        <div style={{ flex: 1, paddingRight: 110 }}>
          <div style={{ opacity: b2TitleOp, fontFamily: bebas, fontSize: 130, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 0.9 }}>The <span style={{ color: RED }}>Pricing</span><br />Gap</div>
          <div style={{ opacity: b2PunchOp, fontFamily: inter, fontSize: 34, color: COLORS.text, fontWeight: 400, marginTop: 28, lineHeight: 1.5 }}>
            Every app shows one number — <span style={{ color: COLORS.orange, fontWeight: 700 }}>today's price.</span><br />No history. No prediction. No way to know if it's a deal.
          </div>
        </div>
      </AbsoluteFill>

      {/* ═══ BEAT 3 — ANALYTICS GAP (clean) ═══ */}
      <AbsoluteFill style={{ opacity: b3, justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 36 }}>
        <div style={{ opacity: b3TitleOp, fontFamily: bebas, fontSize: 110, color: COLORS.text, letterSpacing: "0.02em" }}>The <span style={{ color: RED }}>Analytics</span> Gap</div>
        <div style={{ opacity: cardOp, transform: `scale(${cardScale})`, width: 760, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 16, boxShadow: "0 30px 70px rgba(0,0,0,0.15)", padding: "56px 60px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <div style={{ fontSize: 72 }}>🔒</div>
          <div style={{ fontFamily: bebas, fontSize: 56, color: COLORS.text, letterSpacing: "0.03em" }}>Spending Analytics</div>
          <div style={{ fontFamily: inter, fontSize: 28, color: COLORS.textSoft, fontWeight: 400, textAlign: "center" }}>See what you spent. Learn how to spend less.</div>
          <div style={{ marginTop: 6, backgroundColor: "rgba(232,105,74,0.12)", border: `2px solid ${RED}55`, borderRadius: 999, padding: "10px 28px", fontFamily: inter, fontSize: 22, color: RED, fontWeight: 700, letterSpacing: "0.06em" }}>NEVER BUILT — BY ANY GROCERY PLATFORM</div>
        </div>
        <div style={{ opacity: b3PunchOp, fontFamily: bebas, fontSize: 56, color: COLORS.orange, letterSpacing: "0.03em" }}>Until ValueTrack.</div>
      </AbsoluteFill>

      {/* ═══ BEAT 4 — THREE GAPS ═══ */}
      <AbsoluteFill style={{ opacity: b4, justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <div style={{ opacity: b4TitleOp, transform: `translateY(${b4TitleY}px)`, textAlign: "center", marginBottom: 50 }}>
          <div style={{ fontFamily: bebas, fontSize: 90, color: COLORS.text, letterSpacing: "0.02em" }}>Three Gaps.</div>
          <div style={{ fontFamily: inter, fontSize: 32, color: COLORS.textSoft, fontWeight: 400, marginTop: 4 }}>No platform closes all three.</div>
        </div>
        <div style={{ display: "flex", flexDirection: "row", gap: 40 }}>
          {GAPS.map((g, i) => {
            const start = gapCardStart + i * 110;
            const op = fadeIn(frame, start, start + 30);
            const y = spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 200 }, from: 70, to: 0 });
            const closed = flip > 0.5;
            const Ico = g.icon;
            return (
              <div key={g.name} style={{ opacity: op, transform: `translateY(${y}px)`, width: 350, backgroundColor: COLORS.card, borderRadius: 14, padding: "44px 32px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, boxShadow: "0 16px 40px rgba(0,0,0,0.1)", border: `3px solid ${closed ? GREEN : RED}` }}>
                <Ico size={56} color={closed ? GREEN : RED} />
                <div style={{ fontFamily: bebas, fontSize: 48, color: COLORS.text }}>{g.name}</div>
                <div style={{ position: "relative", height: 40, width: "100%", display: "flex", justifyContent: "center" }}>
                  <span style={{ position: "absolute", whiteSpace: "nowrap", opacity: 1 - flip, fontFamily: inter, fontSize: 21, color: RED, fontWeight: 500 }}>✕ {g.miss}</span>
                  <span style={{ position: "absolute", whiteSpace: "nowrap", opacity: flip, fontFamily: inter, fontSize: 22, color: GREEN, fontWeight: 700 }}>✓ Solved</span>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ opacity: didItOp, transform: `scale(${didItScale})`, marginTop: 56, textAlign: "center" }}>
          <span style={{ fontFamily: bebas, fontSize: 110, color: COLORS.orange, letterSpacing: "0.03em" }}>ValueTrack did it.</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
