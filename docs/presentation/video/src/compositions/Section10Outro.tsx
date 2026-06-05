import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { LogoImg } from "../assets";

const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

export const Section10Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoOpacity = fadeIn(frame, 30, 80);
  const logoScale = spring({ frame: frame - 30, fps, config: { damping: 20, stiffness: 160 }, from: 0.8, to: 1 });
  const taglineOpacity = fadeIn(frame, 90, 150);
  const taglineY = interpolate(frame, [90, 150], [16, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lineScale = interpolate(frame, [80, 140], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bottomBarY = spring({ frame: frame - 180, fps, config: { damping: 22, stiffness: 180 }, from: 100, to: 0 });
  const bottomBarOpacity = fadeIn(frame, 180, 220);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <div style={{ opacity: logoOpacity, transform: `scale(${logoScale})`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 28 }}>
          <LogoImg height={260} />
        </div>
        <div style={{ width: 900, height: 4, backgroundColor: COLORS.orange, transform: `scaleX(${lineScale})`, transformOrigin: "center center", marginBottom: 28 }} />
        <div style={{ opacity: taglineOpacity, transform: `translateY(${taglineY}px)`, fontFamily: inter, fontSize: 36, color: COLORS.text, fontWeight: 300, letterSpacing: "0.1em", textAlign: "center" }}>
          Shop Smarter. Spend Better. <span style={{ color: COLORS.orange, fontWeight: 600 }}>Built for Malaysia</span> — and ready for what's next.
        </div>
      </AbsoluteFill>

      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: COLORS.panelDark, borderTop: `1px solid ${COLORS.border}`, padding: "22px 72px", display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center", transform: `translateY(${bottomBarY}px)`, opacity: bottomBarOpacity }}>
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
