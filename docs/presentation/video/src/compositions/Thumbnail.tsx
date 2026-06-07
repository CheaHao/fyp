import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { IPhoneFrame } from "../components/IPhoneFrame";
import { LogoImg } from "../assets";
import { IconTag, IconChart, IconBuilding } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

// YouTube thumbnail — 1280×720. Static (single frame). Reuses the video's dark
// theme, logo, phone mockup, and orange accent.
export const Thumbnail: React.FC = () => {
  const pills = [
    { icon: <IconTag size={26} color={COLORS.orange} />, label: "Compare every store" },
    { icon: <IconChart size={26} color={COLORS.green} />, label: "ML price forecasts" },
    { icon: <IconBuilding size={26} color={COLORS.blue} />, label: "Aid smart guide" },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />

      <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", paddingLeft: 90, paddingRight: 80, gap: 70 }}>
        {/* Phone mockup with accent glow */}
        <div style={{ position: "relative", flexShrink: 0 }}>
          <div style={{ position: "absolute", inset: -60, borderRadius: 80, background: `radial-gradient(circle, ${COLORS.orange}33, transparent 70%)`, filter: "blur(50px)" }} />
          <div style={{ transform: "rotate(-4deg)" }}>
            <IPhoneFrame width={280}>
              <Img src={staticFile("assets/image9.png")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
            </IPhoneFrame>
          </div>
        </div>

        {/* Copy column */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
          {/* Punchy headline */}
          <div style={{ fontFamily: bebas, fontSize: 132, lineHeight: 0.88, color: COLORS.text, letterSpacing: "0.01em" }}>
            SMARTER<br />
            GROCERY<br />
            <span style={{ color: COLORS.orange }}>SHOPPING.</span>
          </div>

          {/* Feature pills */}
          <div style={{ display: "flex", flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
            {pills.map((p) => (
              <div key={p.label} style={{ display: "flex", alignItems: "center", gap: 12, backgroundColor: COLORS.card, border: `1px solid ${COLORS.borderStrong}`, borderRadius: 999, padding: "12px 22px", boxShadow: "0 10px 30px rgba(0,0,0,0.4)" }}>
                {p.icon}
                <span style={{ fontFamily: inter, fontSize: 24, color: COLORS.text, fontWeight: 600 }}>{p.label}</span>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>

      {/* Actual ValueTrack logo — top right */}
      <div style={{ position: "absolute", top: 40, right: 48 }}>
        <LogoImg height={52} />
      </div>
    </AbsoluteFill>
  );
};
