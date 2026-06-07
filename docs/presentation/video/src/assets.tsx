import React from "react";
import { Img, Sequence, staticFile, Video } from "remotion";
import { COLORS } from "./constants";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadNunito } from "@remotion/google-fonts/Nunito";

const { fontFamily: inter } = loadInter();
const { fontFamily: nunito } = loadNunito();

/**
 * ASSET MANIFEST
 * ──────────────
 * Every NEW asset that still needs to be prepared lives here.
 * Set a value to `true` the moment you drop the real file into
 *   docs/presentation/video/public/assets/<filename>
 * and that slot will switch from a placeholder rectangle to the real asset.
 *
 * Already-existing report screenshots (image4.png, image115.png, etc.) are
 * NOT listed here — they are used directly via <Img> in the compositions.
 */
export const ASSET_READY: Record<string, boolean> = {
  // ── Still images ──────────────────────────────────────────
  "logo-valuetrack.png": false, // §1 + §10 high-res transparent logo
  "bg-supermarket.png": true, // §2 background
  "app-admin-jobs.png": true, // §9 admin jobs screenshot

  // ── Retailer logos (§5 supported retailers) ───────────────
  "logo-aeon.png": true,
  "logo-lotuss.png": true,
  "logo-mydin.png": true,
  "logo-jayagrocer.png": true,

  // ── Mobile demo clips (§9) ────────────────────────────────
  "clip-s9-01-login.mp4": true,
  "clip-s9-02-search.mp4": true,
  "clip-s9-03-product.mp4": true,
  "clip-s9-04-alert.mp4": true,
  "clip-s9-05-cart.mp4": true,
  "clip-s9-06-compare.mp4": true,
  "clip-s9-07-record.mp4": true,
  "clip-s9-08-analytics.mp4": true,
  "clip-s9-09-aid.mp4": true,

  // ── Admin web clips (§9) ──────────────────────────────────
  "clip-s9-10-admin-dash.mp4": true,
  "clip-s9-11-admin-jobs.mp4": true,
};

const fileName = (path: string) => path.split("/").pop() ?? path;

// A file is "ready" unless it is explicitly listed in the manifest as false.
// Existing assets (image115.png, etc.) are not in the manifest → always ready.
const isReady = (path: string) => ASSET_READY[fileName(path)] !== false;

// ── Placeholder rectangle ────────────────────────────────────────────────────
export const Placeholder: React.FC<{
  label: string;
  sub?: string;
  style?: React.CSSProperties;
  fill?: boolean;
}> = ({ label, sub, style, fill }) => (
  <div
    style={{
      ...(fill ? { position: "absolute", inset: 0 } : {}),
      width: "100%",
      height: "100%",
      backgroundColor: "rgba(255,145,77,0.07)",
      border: `2px dashed ${COLORS.orange}99`,
      borderRadius: 10,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      boxSizing: "border-box",
      padding: 12,
      ...style,
    }}
  >
    <span style={{ fontSize: 22 }}>🆕</span>
    <span
      style={{
        fontFamily: inter,
        fontSize: 14,
        color: COLORS.orange,
        fontWeight: 600,
        letterSpacing: "0.04em",
        textAlign: "center",
        wordBreak: "break-all",
      }}
    >
      {label}
    </span>
    {sub ? (
      <span
        style={{
          fontFamily: inter,
          fontSize: 11,
          color: COLORS.cream,
          opacity: 0.6,
          textAlign: "center",
        }}
      >
        {sub}
      </span>
    ) : null}
  </div>
);

// ── Asset-aware image ────────────────────────────────────────────────────────
// Renders the real <Img> when ready, otherwise a labelled placeholder box.
export const AssetImg: React.FC<{
  src: string; // e.g. "assets/bg-supermarket.jpg"
  style?: React.CSSProperties;
  placeholderSub?: string;
}> = ({ src, style, placeholderSub }) => {
  if (isReady(src)) {
    return <Img src={staticFile(src)} style={style} />;
  }
  // Strip visual filters/transforms so the placeholder label stays readable,
  // keep only layout-related properties.
  const { filter, transform, objectFit, ...layout } = style ?? {};
  return <Placeholder label={fileName(src)} sub={placeholderSub} style={layout} />;
};

// ── ValueTrack logo ──────────────────────────────────────────────────────────
// Prefers a high-res transparent logo (crisp at any size). Falls back to the
// low-res report logo (image172, white bg) via multiply-blend + upscale clip —
// usable but soft when enlarged, hence the recommendation to supply logo-valuetrack.png.
// Crisp vector recreation of the ValueTrack lockup — green price tag + wordmark in
// the brand teal. Scales to any size with no blur. `height` = tag size.
export const ValueTrackLogo: React.FC<{ height: number }> = ({ height }) => {
  const fontSize = height * 0.6;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: height * 0.16 }}>
      <svg width={height} height={height} viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
        <defs>
          <linearGradient id="vtTagGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9ccc65" />
            <stop offset="100%" stopColor="#7cb342" />
          </linearGradient>
        </defs>
        <g transform="rotate(-10 50 50)">
          <path d="M40 12 H84 a8 8 0 0 1 8 8 V84 a8 8 0 0 1 -8 8 H20 a8 8 0 0 1 -8 -8 V36 Z" fill="url(#vtTagGrad)" />
          <circle cx="31" cy="31" r="6.5" fill={COLORS.bg} />
          <text x="55" y="70" fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontWeight={700} fontSize={48} fill="#ffffff" textAnchor="middle">$</text>
        </g>
      </svg>
      <span style={{ fontFamily: nunito, fontWeight: 800, fontSize, color: "#1e4d47", letterSpacing: "-0.015em", lineHeight: 1, whiteSpace: "nowrap" }}>ValueTrack</span>
    </div>
  );
};

export const LogoImg: React.FC<{ height: number }> = ({ height }) => {
  // logo-trim.png is the tightly-cropped lockup (1208×362), dark art on a white bg.
  // On the dark canvas, present it on a white rounded chip so the original brand
  // colors render correctly (invert/blend tricks distort the hues). object-fit:contain
  // so it can never be cropped.
  return (
    <div style={{ backgroundColor: "#ffffff", borderRadius: height * 0.16, padding: `${height * 0.18}px ${height * 0.34}px`, display: "inline-flex", boxShadow: "0 24px 60px rgba(0,0,0,0.4)" }}>
      <Img src={staticFile("assets/logo-trim.png")} style={{ height, objectFit: "contain" }} />
    </div>
  );
};

// ── Asset-aware video ────────────────────────────────────────────────────────
// Renders the real <Video> (inside a Sequence so it plays from its own start)
// when ready, otherwise renders `fallback` (usually an existing screenshot) or
// a placeholder box.
export const AssetVideo: React.FC<{
  src: string; // e.g. "assets/clip-s9-01-login.mp4"
  stepFrom: number; // absolute frame the step begins (for Sequence offset)
  durationInFrames?: number; // length of the step window — bounds the Sequence
  style?: React.CSSProperties;
  fallback?: React.ReactNode; // shown when the clip is not ready yet
}> = ({ src, stepFrom, durationInFrames, style, fallback }) => {
  if (isReady(src)) {
    return (
      <Sequence from={stepFrom} durationInFrames={durationInFrames} layout="none">
        <Video
          src={staticFile(src)}
          muted
          pauseWhenBuffering
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top",
            ...style,
          }}
        />
      </Sequence>
    );
  }
  if (fallback) return <>{fallback}</>;
  return <Placeholder label={fileName(src)} sub="video clip" fill />;
};
