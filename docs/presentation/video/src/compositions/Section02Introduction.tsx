import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { AssetImg } from "../assets";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const Kicker: React.FC<{ text: string; opacity: number }> = ({ text, opacity }) => (
  <div style={{ opacity, display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
    <div style={{ width: 36, height: 3, backgroundColor: COLORS.orange }} />
    <span style={{ fontFamily: inter, fontSize: 22, color: COLORS.orange, fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase" }}>{text}</span>
  </div>
);

const Source: React.FC<{ opacity: number }> = ({ opacity }) => (
  <div style={{ position: "absolute", bottom: 56, left: 0, right: 0, textAlign: "center", opacity, fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 600 }}>
    Source: Department of Statistics Malaysia, Food Security Indicators Preliminary Report 2025
  </div>
);

export const Section02Introduction: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bgImgOpacity = interpolate(frame, [0, 30, 870, 960], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // A — THE SQUEEZE (−69.1%)
  const screenA = fade(frame, 0, 30, 440, 470);
  const dropScale = spring({ frame: frame - 60, fps, config: { damping: 12, stiffness: 220, mass: 1.1 }, from: 0.4, to: 1 });
  const dropOp = fadeIn(frame, 60, 100);
  const aLabelOp = fadeIn(frame, 150, 190);
  const aSrcOp = fadeIn(frame, 300, 340);

  // B — FIGURE 1.1 (95.1% → 67.9%)
  const screenB = fade(frame, 440, 470, 870, 900);
  const bTitleOp = fadeIn(frame, 470, 510);
  const bTitleY = spring({ frame: frame - 470, fps, config: { damping: 16, stiffness: 160 }, from: 28, to: 0 });
  const bar1 = interpolate(frame, [540, 600], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bar2 = interpolate(frame, [610, 680], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const dropArrowOp = fadeIn(frame, 700, 740);
  const bSrcOp = fadeIn(frame, 760, 800);

  // C — THE RESPONSE (77%)
  const screenC = fade(frame, 870, 900, 1140, 1170);
  const pctScale = spring({ frame: frame - 910, fps, config: { damping: 11, stiffness: 220, mass: 1.2 }, from: 0.3, to: 1 });
  const pctOpacity = fadeIn(frame, 910, 950);
  const pctLabelOpacity = fadeIn(frame, 990, 1030);

  // D — THE GAP
  const screenD = fade(frame, 1140, 1170, 1410, 1470);
  const gapKicker = fadeIn(frame, 1190, 1230);
  const gapLine1 = fadeIn(frame, 1250, 1300);
  const gapLine2 = fadeIn(frame, 1380, 1430);

  const BAR_H = 380;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <AbsoluteFill style={{ opacity: bgImgOpacity }}>
        <AssetImg src="assets/bg-supermarket.png" placeholderSub="§2 background — supermarket aisle photo" style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(16px) saturate(0.85) brightness(0.5)", transform: "scale(1.08)" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, opacity: interpolate(frame, [0, 30], [1, 0.78], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }} />
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, opacity: interpolate(frame, [870, 960], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }} />
      <TechBackground />

      {/* A — THE SQUEEZE */}
      <AbsoluteFill style={{ opacity: screenA, justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <Kicker text="The Squeeze" opacity={fadeIn(frame, 30, 70)} />
        <div style={{ fontFamily: bebas, fontSize: 280, color: COLORS.orange, lineHeight: 0.9, transform: `scale(${dropScale})`, opacity: dropOp }}>−69.1%</div>
        <div style={{ opacity: aLabelOp, fontFamily: inter, fontSize: 42, color: COLORS.text, fontWeight: 600, textAlign: "center", maxWidth: 1200, lineHeight: 1.4 }}>
          decline in Malaysians' food purchasing power between <b>1980 and 2024</b>, driven by persistent inflation.
        </div>
        <Source opacity={aSrcOp} />
      </AbsoluteFill>

      {/* B — FIGURE 1.1 */}
      <AbsoluteFill style={{ opacity: screenB, justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <div style={{ opacity: bTitleOp, transform: `translateY(${bTitleY}px)`, fontFamily: bebas, fontSize: 92, color: COLORS.text, letterSpacing: "0.02em", marginBottom: 24, textAlign: "center" }}>Groceries Hit The Hardest.</div>
        <div style={{ opacity: bTitleOp, fontFamily: inter, fontSize: 34, color: COLORS.textSoft, fontWeight: 500, marginBottom: 96 }}>Purchasing power for groceries bought for consumption at home</div>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "flex-end", gap: 90, height: BAR_H + 80 }}>
          {/* 2011 bar */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <div style={{ fontFamily: bebas, fontSize: 64, color: COLORS.green }}>95.1%</div>
            <div style={{ width: 180, height: BAR_H * 0.951 * bar1, backgroundColor: COLORS.green, borderRadius: "10px 10px 0 0" }} />
            <div style={{ fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 600 }}>2011</div>
          </div>
          {/* arrow */}
          <div style={{ opacity: dropArrowOp, display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 120 }}>
            <span style={{ fontFamily: bebas, fontSize: 56, color: COLORS.red }}>−27.2</span>
            <span style={{ fontFamily: inter, fontSize: 20, color: COLORS.red, fontWeight: 600 }}>points</span>
            <span style={{ fontSize: 48, color: COLORS.red }}>↓</span>
          </div>
          {/* 2024 bar */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <div style={{ fontFamily: bebas, fontSize: 64, color: COLORS.red }}>67.9%</div>
            <div style={{ width: 180, height: BAR_H * 0.679 * bar2, backgroundColor: COLORS.red, borderRadius: "10px 10px 0 0" }} />
            <div style={{ fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 600 }}>2024</div>
          </div>
        </div>
        <Source opacity={bSrcOp} />
      </AbsoluteFill>

      {/* C — THE RESPONSE */}
      <AbsoluteFill style={{ opacity: screenC, justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <Kicker text="The Response" opacity={fadeIn(frame, 900, 940)} />
        <div style={{ fontFamily: bebas, fontSize: 380, color: COLORS.orange, lineHeight: 0.85, transform: `scale(${pctScale})`, opacity: pctOpacity }}>77%</div>
        <div style={{ opacity: pctLabelOpacity, fontFamily: inter, fontSize: 40, color: COLORS.text, fontWeight: 500, textAlign: "center", maxWidth: 1150 }}>
          of Malaysians fight back — comparing prices on every single grocery trip.
        </div>
      </AbsoluteFill>

      {/* D — THE GAP */}
      <AbsoluteFill style={{ opacity: screenD, justifyContent: "center", alignItems: "center", flexDirection: "column", paddingLeft: 180, paddingRight: 180 }}>
        <Kicker text="The Gap" opacity={gapKicker} />
        <div style={{ opacity: gapLine1, fontFamily: bebas, fontSize: 96, color: COLORS.text, textAlign: "center", lineHeight: 1, marginBottom: 24 }}>But they're flying blind.</div>
        <div style={{ opacity: gapLine2, fontFamily: inter, fontSize: 40, color: COLORS.textSoft, fontWeight: 500, textAlign: "center", lineHeight: 1.5 }}>
          Every app they use shows only <b style={{ color: COLORS.orange }}>today's price</b>. Nothing more.
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
