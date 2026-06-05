import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { LogoImg } from "../assets";

const { fontFamily: inter } = loadInter();

export const Section01FrontPage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Logo entrance — scale up + fade + subtle rise
  const logoScale = spring({ frame: frame - 30, fps, config: { damping: 16, stiffness: 150 }, from: 0.6, to: 1 });
  const logoOpacity = interpolate(frame, [30, 75], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const logoY = interpolate(frame, [30, 90], [40, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Orange underline sweep
  const lineScale = interpolate(frame, [120, 180], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Subtitle
  const subtitleOpacity = interpolate(frame, [170, 215], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const subtitleY = interpolate(frame, [170, 215], [18, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Bottom bar
  const bottomBarY = spring({ frame: frame - 300, fps, config: { damping: 22, stiffness: 180 }, from: 120, to: 0 });
  const bottomBarOpacity = interpolate(frame, [300, 330], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Top label
  const topLabelOpacity = interpolate(frame, [420, 455], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />
      {/* Top label */}
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, textAlign: "center", opacity: topLabelOpacity, fontFamily: inter, fontSize: 20, letterSpacing: "0.35em", color: COLORS.textSoft, fontWeight: 400, textTransform: "uppercase" }}>
        CAT404 &nbsp;·&nbsp; PIXEL 2026 &nbsp;·&nbsp; Universiti Sains Malaysia
      </div>

      {/* Logo + subtitle */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <div style={{ opacity: logoOpacity, transform: `translateY(${logoY}px) scale(${logoScale})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <LogoImg height={300} />
        </div>
        <div style={{ width: 1050, height: 5, backgroundColor: COLORS.orange, marginTop: 24, transform: `scaleX(${lineScale})`, transformOrigin: "center center" }} />
        <div style={{ opacity: subtitleOpacity, transform: `translateY(${subtitleY}px)`, fontFamily: inter, fontSize: 26, color: COLORS.textSoft, letterSpacing: "0.28em", fontWeight: 400, textTransform: "uppercase", marginTop: 28 }}>
          Smart Purchase &amp; Savings Assistant
        </div>
      </AbsoluteFill>

      {/* Bottom info bar */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: COLORS.panelDark, borderTop: `1px solid ${COLORS.border}`, paddingTop: 24, paddingBottom: 24, paddingLeft: 72, paddingRight: 72, display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center", transform: `translateY(${bottomBarY}px)`, opacity: bottomBarOpacity }}>
        <div style={{ fontFamily: inter, fontSize: 19, color: COLORS.textOnDark, fontWeight: 300, letterSpacing: "0.04em" }}>
          <span style={{ color: COLORS.orange, fontWeight: 600 }}>Student</span>{"  ·  "}Cheng Chea Hao{"  ·  "}cheahaocheng@gmail.com
        </div>
        <div style={{ fontFamily: inter, fontSize: 19, color: COLORS.textOnDark, fontWeight: 300, letterSpacing: "0.04em" }}>
          <span style={{ color: COLORS.orange, fontWeight: 600 }}>Supervisor</span>{"  ·  "}Dr. Zarul Fitri Zaaba{"  ·  "}zarulfitri@usm.my
        </div>
      </div>
    </AbsoluteFill>
  );
};
