import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { COLORS } from "../constants";
import { TechBackground } from "../components/TechBackground";
import { IPhoneFrame } from "../components/IPhoneFrame";
import { BrowserFrame } from "../components/BrowserFrame";
import { AssetImg, AssetVideo } from "../assets";

const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: inter } = loadInter();

const fadeIn = (f: number, s: number, e: number) => interpolate(f, [s, e], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const fade = (f: number, iS: number, iE: number, oS: number, oE: number) => interpolate(f, [iS, iE, oS, oE], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

// Each step's `dur` is sized close to its source clip length (clip frames @30fps
// + a small margin), so the clip plays once at natural speed and the step then
// cross-fades — no frozen tail, and no playbackRate (slowed clips stuttered /
// rewound). Very short clips get a readable minimum so the title/desc can be read.
//   clip lengths @30fps: login 261 · search 364 · product 311 · alert 404 ·
//   cart 98 · compare 456 · record 199 · analytics 456 · aid 819 ·
//   admin-dash 199 · admin-jobs 188
const MOBILE_STEPS = [
  { id: "login", label: "1 · Landing", clip: "assets/clip-s9-01-login.mp4", fallback: "assets/image147.png", title: "Track prices. Save money.", desc: "Sign in — Home loads with trending products, 21 categories, and live data from every supermarket.", highlight: "", from: 210, dur: 300 },
  { id: "search", label: "2 · Search", clip: "assets/clip-s9-02-search.mp4", fallback: "assets/image94.png", title: "Search", desc: "Type \"Maggi\" — results return in under one second, ranked by relevance.", highlight: "PostgreSQL full-text search", from: 510, dur: 400 },
  { id: "product", label: "3 · Product", clip: "assets/clip-s9-03-product.mp4", fallback: "assets/image9.png", title: "Product Details", desc: "Every supermarket's price side by side — the cheapest store is highlighted instantly.", highlight: "30-day price history + Prophet ML forecast", from: 910, dur: 345 },
  { id: "alert", label: "4 · Alert", clip: "assets/clip-s9-04-alert.mp4", fallback: "assets/image9.png", title: "Add + Alert", desc: "Add to cart, then set a price-drop alert in two taps.", highlight: "System watches the price for you", from: 1255, dur: 435 },
  { id: "cart", label: "5 · Cart", clip: "assets/clip-s9-05-cart.mp4", fallback: "assets/image25.png", title: "My Cart", desc: "3 items across multiple supermarkets — ready to compare.", highlight: "", from: 1690, dur: 200 },
  { id: "compare", label: "6 · Smart Basket", clip: "assets/clip-s9-06-compare.mp4", fallback: "assets/image15.png", title: "Compare Prices", desc: "One tap compares the whole cart across every store.", highlight: "Smart basket finds your cheapest combination", from: 1890, dur: 485 },
  { id: "record", label: "7 · Record", clip: "assets/clip-s9-07-record.mp4", fallback: "assets/image15.png", title: "Record Spending", desc: "Log the purchase — it flows straight into analytics.", highlight: "", from: 2375, dur: 240 },
  { id: "analytics", label: "8 · Analytics", clip: "assets/clip-s9-08-analytics.mp4", fallback: "assets/image58.png", title: "Spending Analytics", desc: "Monthly total, category donut, and a personalized insight on how to save more.", highlight: "First grocery analytics tool in the world", from: 2615, dur: 485 },
  { id: "aid", label: "9 · Aid Guide", clip: "assets/clip-s9-09-aid.mp4", fallback: "assets/image22.png", title: "SARA / MyKasih Guide", desc: "Select SARA — the MyKasih Basket Builder filters eligible items by your balance.", highlight: "Every ringgit of aid, maximized", from: 3100, dur: 850 },
];

const ADMIN_STEPS = [
  { id: "dashboard", label: "Admin Dashboard · API Health", clip: "assets/clip-s9-10-admin-dash.mp4", fallback: "assets/image115.png", url: "valuetrack.admin/dashboard", from: 4100, dur: 300 },
  { id: "jobs", label: "Data Pipeline · Job History", clip: "assets/clip-s9-11-admin-jobs.mp4", fallback: "assets/app-admin-jobs.png", url: "valuetrack.admin/jobs", from: 4400, dur: 300 },
];

// The clip only mounts while its own step window is on screen (plus a small fade
// pad). Mounting all 11 videos at once made Remotion seek every clip every frame,
// which caused the back-and-forth flashing — keeping one video mounted fixes it.
const FALLBACK_IMG = (fallback: string) => (
  <AssetImg src={fallback} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
);

const ClipOrImg: React.FC<{ clip: string; fallback: string; stepFrom: number; dur: number; active: boolean }> = ({ clip, fallback, stepFrom, dur, active }) => {
  if (!active) return FALLBACK_IMG(fallback);
  return <AssetVideo src={clip} stepFrom={stepFrom} durationInFrames={dur} fallback={FALLBACK_IMG(fallback)} />;
};

export const Section09Demo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const introOpacity = fade(frame, 0, 30, 180, 210);
  const introY = interpolate(frame, [30, 60], [30, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const badgeOpacity = fadeIn(frame, 90, 120);

  const phoneOpacity = fade(frame, 180, 240, 3950, 3980);
  const phoneScale = spring({ frame: frame - 180, fps, config: { damping: 20, stiffness: 180 }, from: 0.85, to: 1 });
  const stepFades = MOBILE_STEPS.map((s) => fade(frame, s.from, s.from + 12, s.from + s.dur - 12, s.from + s.dur));

  const transOpacity = fade(frame, 3950, 3980, 4070, 4100);
  const transY = interpolate(frame, [3970, 4010], [20, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const adminOpacity = fade(frame, 4070, 4100, 4700, 4760);
  const browserScale = spring({ frame: frame - 4100, fps, config: { damping: 20, stiffness: 160 }, from: 0.88, to: 1 });
  const adminStep1Opacity = fade(frame, 4100, 4130, 4370, 4400);
  const adminStep2Opacity = fade(frame, 4400, 4430, 4670, 4700);
  const adminInfo1 = fade(frame, 4200, 4260, 4350, 4400);
  const adminInfo2 = fade(frame, 4460, 4520, 4640, 4700);

  const closingOpacity = fadeIn(frame, 4700, 4760);
  const closingTextOpacity = fadeIn(frame, 4790, 4850);

  const activeStep = MOBILE_STEPS.findIndex((s, i) => { const next = MOBILE_STEPS[i + 1]; return frame >= s.from && (next ? frame < next.from : true); });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <TechBackground />

      {/* INTRO */}
      <AbsoluteFill style={{ opacity: introOpacity, justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 28 }}>
        <div style={{ transform: `translateY(${introY}px)`, fontFamily: bebas, fontSize: 100, color: COLORS.text, letterSpacing: "0.03em", textAlign: "center" }}>
          Enough talking.<br /><span style={{ color: COLORS.orange }}>Here is the platform.</span>
        </div>
        <div style={{ opacity: badgeOpacity, display: "flex", gap: 24 }}>
          {["📱 Consumer Mobile", "⚙️ Staff Web"].map((b, i) => {
            const bScale = spring({ frame: frame - (90 + i * 12), fps, config: { damping: 13, stiffness: 200 }, from: 0.7, to: 1 });
            return (<div key={b} style={{ transform: `scale(${bScale})`, backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "10px 28px", fontFamily: inter, fontSize: 18, color: COLORS.text, fontWeight: 500, boxShadow: "0 8px 20px rgba(0,0,0,0.08)" }}>{b}</div>);
          })}
        </div>
      </AbsoluteFill>

      {/* MOBILE — phone left of centre, roomy info column on the right */}
      <AbsoluteFill style={{ opacity: phoneOpacity }}>
        {/* step rail */}
        <div style={{ position: "absolute", left: 48, top: "50%", transform: "translateY(-50%)", display: "flex", flexDirection: "column", gap: 18 }}>
          {MOBILE_STEPS.map((s, i) => {
            const isActive = i === activeStep, isPast = i < activeStep;
            return (
              <div key={s.id} style={{ fontFamily: inter, fontSize: 26, color: isActive ? COLORS.orange : isPast ? COLORS.green : COLORS.textFaint, fontWeight: isActive ? 700 : 500, letterSpacing: "0.03em", display: "flex", alignItems: "center", gap: 11 }}>
                <span style={{ fontSize: 22 }}>{isPast ? "✓" : isActive ? "▶" : "○"}</span>{s.label.split(" · ")[1]}
              </div>
            );
          })}
        </div>

        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 110, paddingLeft: 140 }}>
          {/* phone */}
          <div style={{ transform: `scale(${phoneScale})`, flexShrink: 0 }}>
            <IPhoneFrame width={380}>
              {MOBILE_STEPS.map((s, i) => (<div key={s.id} style={{ position: "absolute", inset: 0, opacity: stepFades[i] }}><ClipOrImg clip={s.clip} fallback={s.fallback} stepFrom={s.from} dur={s.dur} active={frame >= s.from - 15 && frame < s.from + s.dur + 15} /></div>))}
            </IPhoneFrame>
          </div>
          {/* info column */}
          <div style={{ width: 620, height: 700, position: "relative", flexShrink: 0 }}>
            {MOBILE_STEPS.map((s, i) => (
              <div key={s.id} style={{ position: "absolute", top: "50%", transform: "translateY(-50%)", opacity: stepFades[i], display: "flex", flexDirection: "column", gap: 22 }}>
                <span style={{ fontFamily: inter, fontSize: 22, color: COLORS.orange, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>{s.label}</span>
                <div style={{ fontFamily: bebas, fontSize: 76, color: COLORS.text, letterSpacing: "0.02em", lineHeight: 0.95 }}>{s.title}</div>
                <div style={{ fontFamily: inter, fontSize: 30, color: COLORS.text, fontWeight: 500, lineHeight: 1.5 }}>{s.desc}</div>
                {s.highlight ? (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 12, backgroundColor: COLORS.card, border: `2px solid ${COLORS.orange}`, borderRadius: 14, padding: "16px 24px", boxShadow: "0 10px 28px rgba(0,0,0,0.1)", alignSelf: "flex-start" }}>
                    <span style={{ color: COLORS.orange, fontSize: 24 }}>✦</span>
                    <span style={{ fontFamily: inter, fontSize: 24, color: COLORS.text, fontWeight: 600 }}>{s.highlight}</span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>

      {/* TRANSITION */}
      <AbsoluteFill style={{ opacity: transOpacity, justifyContent: "center", alignItems: "center" }}>
        <div style={{ transform: `translateY(${transY}px)`, fontFamily: bebas, fontSize: 84, color: COLORS.text, letterSpacing: "0.03em", textAlign: "center" }}>Now — the engine behind it all.</div>
      </AbsoluteFill>

      {/* ADMIN — dashboard centred (lifted a little), pills pinned at the bottom clear of the shadow */}
      <AbsoluteFill style={{ opacity: adminOpacity }}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: 150 }}>
          <div style={{ transform: `scale(${browserScale})` }}>
            {ADMIN_STEPS.map((s, i) => {
              const stepOpacity = i === 0 ? adminStep1Opacity : adminStep2Opacity;
              return (
                <div key={s.id} style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "center", alignItems: "center", opacity: stepOpacity }}>
                  <div style={{ position: "absolute", top: -54, left: 0, backgroundColor: COLORS.orange, borderRadius: 6, padding: "8px 22px", fontFamily: inter, fontSize: 18, color: "#fff", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{s.label}</div>
                  <BrowserFrame width={1320} height={680} url={s.url}><ClipOrImg clip={s.clip} fallback={s.fallback} stepFrom={s.from} dur={s.dur} active={frame >= s.from - 15 && frame < s.from + s.dur + 15} /></BrowserFrame>
                </div>
              );
            })}
            <BrowserFrame width={1320} height={680} url="valuetrack.admin/dashboard" />
          </div>
        </AbsoluteFill>
        {/* info zone — pinned bottom, clear of the dashboard shadow */}
        <div style={{ position: "absolute", bottom: 54, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ opacity: adminInfo1, display: "flex", gap: 18 }}>
            {[{ label: "PostgreSQL", status: "Active" }, { label: "Redis", status: "Active" }, { label: "4 BullMQ Queues", status: "Running" }].map((p) => (
              <div key={p.label} style={{ backgroundColor: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "14px 28px", fontFamily: inter, fontSize: 22, color: COLORS.text, fontWeight: 600, boxShadow: "0 8px 22px rgba(0,0,0,0.1)" }}>{p.label} <span style={{ color: COLORS.green, fontWeight: 700 }}>✓ {p.status}</span></div>
            ))}
          </div>
          <div style={{ opacity: adminInfo2, fontFamily: inter, fontSize: 26, color: COLORS.text, fontWeight: 600, textAlign: "center" }}>OpenDOSM PriceCatcher + Jaya Grocer ingested automatically — the system runs itself.</div>
        </div>
      </AbsoluteFill>

      {/* CLOSING */}
      <AbsoluteFill style={{ opacity: closingOpacity, justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
        <div style={{ opacity: closingTextOpacity, textAlign: "center" }}>
          <div style={{ fontFamily: bebas, fontSize: 100, color: COLORS.text, letterSpacing: "0.03em" }}>One platform. <span style={{ color: COLORS.orange }}>Every role.</span></div>
          <div style={{ fontFamily: bebas, fontSize: 100, color: COLORS.text, letterSpacing: "0.03em" }}>Built for Malaysia.</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
