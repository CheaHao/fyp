import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { IPhoneFrame } from "../components/IPhoneFrame";
import { LogoImg } from "../assets";
import { TechLogo, IconCheck } from "../components/visuals";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

// Shared 1280×720 highlight frame: dark theme, grid/glow, logo top-right.
const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
    <TechBackground />
    {children}
    <div style={{ position: "absolute", top: 36, right: 44 }}>
      <LogoImg height={44} />
    </div>
  </AbsoluteFill>
);

const Kicker: React.FC<{ text: string; color: string }> = ({ text, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
    <div style={{ width: 34, height: 4, backgroundColor: color, borderRadius: 2 }} />
    <span style={{ fontFamily: inter, fontSize: 22, color, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase" }}>{text}</span>
  </div>
);

const Bullet: React.FC<{ text: string; color: string }> = ({ text, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
    <div style={{ width: 34, height: 34, borderRadius: 999, backgroundColor: `${color}22`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <IconCheck size={20} color={color} strokeWidth={2.5} />
    </div>
    <span style={{ fontFamily: inter, fontSize: 28, color: COLORS.text, fontWeight: 500 }}>{text}</span>
  </div>
);

const Phone: React.FC<{ screenshot: string; accent: string }> = ({ screenshot, accent }) => (
  <div style={{ position: "relative", flexShrink: 0 }}>
    <div style={{ position: "absolute", inset: -55, borderRadius: 80, background: `radial-gradient(circle, ${accent}33, transparent 70%)`, filter: "blur(48px)" }} />
    <div style={{ transform: "rotate(-4deg)" }}>
      <IPhoneFrame width={270}>
        <Img src={staticFile(screenshot)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
      </IPhoneFrame>
    </div>
  </div>
);

// Reusable copy + phone layout
const CopyPhone: React.FC<{
  kicker: string; accent: string; title: React.ReactNode; bullets: string[]; screenshot: string;
}> = ({ kicker, accent, title, bullets, screenshot }) => (
  <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", paddingLeft: 90, paddingRight: 80, gap: 80 }}>
    <Phone screenshot={screenshot} accent={accent} />
    <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
      <Kicker text={kicker} color={accent} />
      <div style={{ fontFamily: bebas, fontSize: 104, lineHeight: 0.9, color: COLORS.text, letterSpacing: "0.01em" }}>{title}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {bullets.map((b) => <Bullet key={b} text={b} color={accent} />)}
      </div>
    </div>
  </AbsoluteFill>
);

// ── 1 · Price comparison + ML forecasting ────────────────────────────────────
export const HighlightPricing: React.FC = () => (
  <Frame>
    <CopyPhone
      kicker="Pricing Intelligence"
      accent={COLORS.orange}
      title={<>COMPARE.<br /><span style={{ color: COLORS.orange }}>FORECAST. SAVE.</span></>}
      bullets={["Live prices across every major store", "30 day history + Prophet ML forecast", "Price drop alerts in two taps"]}
      screenshot="assets/image9.png"
    />
  </Frame>
);

// ── 2 · Smart basket ─────────────────────────────────────────────────────────
export const HighlightSmartBasket: React.FC = () => (
  <Frame>
    <CopyPhone
      kicker="Smart Basket"
      accent={COLORS.green}
      title={<>ONE TAP.<br /><span style={{ color: COLORS.green }}>CHEAPEST CART.</span></>}
      bullets={["Compares your whole cart across stores", "Finds the cheapest store combination", "Saves RM 50 to 100 every month"]}
      screenshot="assets/image15.png"
    />
  </Frame>
);

// ── 3 · Aid smart guide ──────────────────────────────────────────────────────
export const HighlightAid: React.FC = () => (
  <Frame>
    <CopyPhone
      kicker="Aid Smart Guide"
      accent={COLORS.blue}
      title={<>MAXIMIZE<br /><span style={{ color: COLORS.blue }}>EVERY RINGGIT.</span></>}
      bullets={["Built for SARA and MyKasih recipients", "Balance aware spending plans", "Filters items you are eligible for"]}
      screenshot="assets/image22.png"
    />
  </Frame>
);

// ── 4 · Tech / architecture ──────────────────────────────────────────────────
const STACK = [
  { slug: "react", hex: "5b9dff", name: "React Native", icon: null },
  { slug: "nextdotjs", hex: "f3f5f9", name: "Next.js", icon: null },
  { slug: "nestjs", hex: "E0234E", name: "NestJS", icon: null },
  { slug: "postgresql", hex: "5b9dff", name: "PostgreSQL", icon: null },
  { slug: "redis", hex: "FF4438", name: "BullMQ + Redis", icon: null },
  { slug: "python", hex: "ffd43b", name: "Prophet ML", icon: null },
  { slug: "docker", hex: "2496ED", name: "Docker", icon: null },
  { slug: "githubactions", hex: "34d399", name: "CI/CD", icon: null },
];

export const HighlightTech: React.FC = () => (
  <Frame>
    <AbsoluteFill style={{ flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "0 90px", gap: 44 }}>
      <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <Kicker text="Production Grade" color={COLORS.orange} />
        <div style={{ fontFamily: bebas, fontSize: 92, color: COLORS.text, letterSpacing: "0.01em", lineHeight: 0.95 }}>
          BUILT LIKE A <span style={{ color: COLORS.orange }}>REAL PRODUCT.</span>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, width: "100%", maxWidth: 1080 }}>
        {STACK.map((t) => (
          <div key={t.name} style={{ backgroundColor: COLORS.card, border: `1px solid ${COLORS.borderStrong}`, borderRadius: 16, padding: "26px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, boxShadow: "0 12px 36px rgba(0,0,0,0.4)" }}>
            <TechLogo slug={t.slug} hex={t.hex} size={54} />
            <span style={{ fontFamily: inter, fontSize: 22, color: COLORS.text, fontWeight: 600, textAlign: "center" }}>{t.name}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  </Frame>
);
