import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { IPhoneFrame } from "../components/IPhoneFrame";
import { AssetImg } from "../assets";
import { IconTag, IconBuilding, IconChart, IconCheck, IconPhone, IconShield, IconUser } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const ACCENTS = [COLORS.orange, COLORS.green, COLORS.blue];

const CapabilityScene: React.FC<{
  opacity: number; sceneStart: number; phoneSide: "left" | "right";
  screenshot: string; icon: React.ReactNode; accent: string; title: string; bullets: string[];
}> = ({ opacity, sceneStart, phoneSide, screenshot, icon, accent, title, bullets }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phoneY = spring({ frame: frame - sceneStart - 10, fps, config: { damping: 18, stiffness: 130 }, from: 80, to: 0 });
  const phoneOp = fadeIn(frame, sceneStart + 10, sceneStart + 50);
  const floatY = Math.sin((frame - sceneStart) / 22) * 6;
  const titleOp = fadeIn(frame, sceneStart + 55, sceneStart + 95);

  const phone = (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", opacity: phoneOp }}>
      <div style={{ transform: `translateY(${phoneY + floatY}px)`, position: "relative" }}>
        <div style={{ position: "absolute", inset: -40, borderRadius: 60, background: `radial-gradient(circle, ${accent}26, transparent 70%)`, filter: "blur(20px)" }} />
        <IPhoneFrame width={340}><Img src={staticFile(screenshot)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} /></IPhoneFrame>
      </div>
    </div>
  );

  const copy = (
    <div style={{ width: 600 }}>
      <div style={{ opacity: titleOp, display: "flex", alignItems: "center", gap: 18, marginBottom: 30 }}>
        <div style={{ width: 72, height: 72, borderRadius: 18, backgroundColor: `${accent}1f`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</div>
        <div style={{ fontFamily: bebas, fontSize: 96, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 0.92 }}>{title}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {bullets.map((b, i) => {
          const bs = sceneStart + 120 + i * 50;
          const op = fadeIn(frame, bs, bs + 30);
          const x = interpolate(frame, [bs, bs + 30], [-24, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={b} style={{ opacity: op, transform: `translateX(${x}px)`, display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 38, height: 38, borderRadius: 999, backgroundColor: `${accent}1f`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><IconCheck size={22} color={accent} strokeWidth={2.5} /></div>
              <span style={{ fontFamily: inter, fontSize: 30, color: COLORS.text, fontWeight: 500 }}>{b}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{ opacity, justifyContent: "center", alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 90 }}>
        {phoneSide === "left" ? <>{phone}{copy}</> : <>{copy}{phone}</>}
      </div>
    </AbsoluteFill>
  );
};

const RoleFigure: React.FC<{ accent: string; badge: React.ReactNode; size?: number }> = ({ accent, badge, size = 130 }) => (
  <div style={{ position: "relative", width: size, height: size }}>
    <div style={{ width: size, height: size, borderRadius: "50%", backgroundColor: `${accent}18`, border: `3px solid ${accent}`, display: "flex", alignItems: "center", justifyContent: "center" }}><IconUser size={size * 0.55} color={accent} strokeWidth={1.5} /></div>
    <div style={{ position: "absolute", bottom: -4, right: -4, width: size * 0.38, height: size * 0.38, borderRadius: "50%", backgroundColor: accent, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 16px rgba(0,0,0,0.15)" }}>{badge}</div>
  </div>
);

export const Section05Solution: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const introOp = fade(frame, 0, 30, 120, 160);
  const introY = spring({ frame, fps, config: { damping: 16, stiffness: 150 }, from: 34, to: 0 });
  const rolesTitleY = spring({ frame: frame - 2070, fps, config: { damping: 16, stiffness: 160 }, from: 26, to: 0 });
  const cap1 = fade(frame, 160, 200, 760, 800);
  const cap2 = fade(frame, 800, 840, 1400, 1440);
  const cap3 = fade(frame, 1440, 1480, 1980, 2020);
  const roles = fade(frame, 2020, 2070, 2300, 2340);

  const rolesTitleOp = fadeIn(frame, 2070, 2110);
  const consumerOp = fadeIn(frame, 2110, 2150);
  const consumerY = spring({ frame: frame - 2110, fps, config: { damping: 18, stiffness: 170 }, from: 80, to: 0 });
  const staffOp = fadeIn(frame, 2170, 2210);
  const staffY = spring({ frame: frame - 2170, fps, config: { damping: 18, stiffness: 170 }, from: 80, to: 0 });

  // RETAILERS — own scene
  const retailers = fade(frame, 2340, 2400, 2640, 2700);
  const retailerTitleOp = fadeIn(frame, 2400, 2450);

  const TIERS = [
    { name: "Staff", access: "View prices · run ingestion jobs", level: 1 },
    { name: "Manager", access: "+ manage products, aid & data", level: 2 },
    { name: "Admin", access: "+ full system & user control", level: 3 },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />
      {/* INTRO */}
      <AbsoluteFill style={{ opacity: introOp, justifyContent: "center", alignItems: "center" }}>
        <div style={{ textAlign: "center", transform: `translateY(${introY}px)` }}>
          <div style={{ fontFamily: inter, fontSize: 26, color: COLORS.textSoft, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", marginBottom: 12 }}>The Solution</div>
          <div style={{ fontFamily: bebas, fontSize: 110, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 1 }}>Three gaps. <span style={{ color: COLORS.orange }}>Closed.</span></div>
        </div>
      </AbsoluteFill>

      <CapabilityScene opacity={cap1} sceneStart={160} phoneSide="left" screenshot="assets/image9.png" icon={<IconTag size={40} color={ACCENTS[0]} />} accent={ACCENTS[0]} title="Pricing Intelligence" bullets={["Compare Aeon · Lotus's · Mydin live", "30-day price history", "Prophet ML predictions", "Alerts + smart basket"]} />
      <CapabilityScene opacity={cap2} sceneStart={800} phoneSide="right" screenshot="assets/image22.png" icon={<IconBuilding size={40} color={ACCENTS[1]} />} accent={ACCENTS[1]} title="Aid Smart Guide" bullets={["SARA & MyKasih support", "Balance-aware plans", "Eligible item filtering", "Partner store map"]} />
      <CapabilityScene opacity={cap3} sceneStart={1440} phoneSide="left" screenshot="assets/image58.png" icon={<IconChart size={40} color={ACCENTS[2]} />} accent={ACCENTS[2]} title="Spending Analytics" bullets={["Monthly dashboard", "Category & store breakdown", "Trend analysis", "Personalized recommendations"]} />

      {/* ROLES */}
      <AbsoluteFill style={{ opacity: roles, justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 44 }}>
        <div style={{ opacity: rolesTitleOp, transform: `translateY(${rolesTitleY}px)`, fontFamily: bebas, fontSize: 70, color: COLORS.text, letterSpacing: "0.03em" }}>One platform. <span style={{ color: COLORS.orange }}>Role-based access.</span></div>
        <div style={{ display: "flex", flexDirection: "row", gap: 48, alignItems: "stretch" }}>
          {/* Consumer */}
          <div style={{ opacity: consumerOp, transform: `translateY(${consumerY}px)`, width: 420, backgroundColor: COLORS.card, borderRadius: 16, padding: "40px 44px", display: "flex", flexDirection: "column", alignItems: "center", gap: 22, boxShadow: "0 20px 50px rgba(0,0,0,0.1)", borderTop: `5px solid ${COLORS.orange}` }}>
            <RoleFigure accent={COLORS.orange} badge={<IconPhone size={28} color="#fff" />} />
            <div style={{ fontFamily: bebas, fontSize: 60, color: COLORS.orange, lineHeight: 1 }}>Consumer</div>
            <div style={{ fontFamily: inter, fontSize: 24, color: COLORS.text, backgroundColor: COLORS.cardAlt, borderRadius: 999, padding: "12px 28px", fontWeight: 600 }}>📱 Mobile + Web</div>
            <div style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 500, textAlign: "center" }}>Full app — every feature</div>
          </div>
          {/* Staff portal — 3 tiers */}
          <div style={{ opacity: staffOp, transform: `translateY(${staffY}px)`, width: 700, backgroundColor: COLORS.card, borderRadius: 16, padding: "48px 52px", display: "flex", flexDirection: "column", gap: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.1)", borderTop: `5px solid ${COLORS.blue}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <RoleFigure accent={COLORS.blue} badge={<IconShield size={28} color="#fff" />} size={100} />
              <div>
                <div style={{ fontFamily: bebas, fontSize: 60, color: COLORS.blue, lineHeight: 1 }}>Staff Portal</div>
                <div style={{ fontFamily: inter, fontSize: 20, color: COLORS.textSoft, fontWeight: 500, marginTop: 4 }}>🌐 Web · escalating access control</div>
              </div>
            </div>
            {TIERS.map((t) => (
              <div key={t.name} style={{ display: "flex", alignItems: "center", gap: 22, backgroundColor: COLORS.cardAlt, borderRadius: 14, padding: "20px 28px" }}>
                <div style={{ display: "flex", gap: 5 }}>
                  {[1, 2, 3].map((b) => (<div key={b} style={{ width: 10, height: 30, borderRadius: 3, backgroundColor: b <= t.level ? COLORS.blue : "rgba(10,10,10,0.12)" }} />))}
                </div>
                <span style={{ fontFamily: bebas, fontSize: 38, color: COLORS.text, width: 160 }}>{t.name}</span>
                <span style={{ fontFamily: inter, fontSize: 22, color: COLORS.textSoft, fontWeight: 500, flex: 1 }}>{t.access}</span>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>

      {/* RETAILERS — dedicated scene */}
      <AbsoluteFill style={{ opacity: retailers, justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 80 }}>
        <div style={{ opacity: retailerTitleOp, textAlign: "center" }}>
          <div style={{ fontFamily: inter, fontSize: 28, color: COLORS.textSoft, fontWeight: 600, letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: 16 }}>Supported Retailers</div>
          <div style={{ fontFamily: bebas, fontSize: 96, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 1 }}>Prices from <span style={{ color: COLORS.orange }}>every major store.</span></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 56, flexWrap: "wrap", maxWidth: 1500 }}>
          {[{ s: "assets/logo-aeon.png", n: "AEON" }, { s: "assets/logo-lotuss.png", n: "Lotus's" }, { s: "assets/logo-mydin.png", n: "Mydin" }, { s: "assets/logo-jayagrocer.png", n: "Jaya Grocer" }].map((r, i) => {
            const op = fadeIn(frame, 2460 + i * 30, 2500 + i * 30);
            const y = spring({ frame: frame - (2460 + i * 30), fps, config: { damping: 16, stiffness: 180 }, from: 50, to: 0 });
            return (
              <div key={r.n} style={{ opacity: op, transform: `translateY(${y}px)`, backgroundColor: "#ffffff", border: `1px solid ${COLORS.borderStrong}`, borderRadius: 16, padding: "36px 48px", boxShadow: "0 18px 44px rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", height: 200, width: 320 }}>
                <AssetImg src={r.s} placeholderSub={r.n} style={{ maxHeight: 120, maxWidth: 220, objectFit: "contain" }} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
