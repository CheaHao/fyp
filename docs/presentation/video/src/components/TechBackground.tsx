import React from "react";
import { AbsoluteFill } from "remotion";
import { COLORS } from "../constants";

/**
 * Ambient backdrop for the dark theme: a faint dot grid, two soft accent
 * radial glows bleeding from opposite corners, and a gentle vignette.
 *
 * Drop it immediately after the section's `backgroundColor: COLORS.bg` fill so
 * it sits behind all content. Purely decorative and static (no per-frame work).
 */
export const TechBackground: React.FC<{
  /** Accent glow colors. Defaults to the brand orange + blue. */
  glowA?: string;
  glowB?: string;
  /** Dot grid spacing in px. */
  grid?: number;
}> = ({ glowA = COLORS.orange, glowB = COLORS.blue, grid = 46 }) => (
  <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
    {/* Dot grid */}
    <AbsoluteFill
      style={{
        backgroundImage: `radial-gradient(rgba(160,180,220,0.09) 1.5px, transparent 1.6px)`,
        backgroundSize: `${grid}px ${grid}px`,
        backgroundPosition: "center",
        // fade the grid out toward the edges so it never competes with content
        maskImage: "radial-gradient(ellipse 75% 72% at 50% 50%, #000 30%, transparent 88%)",
        WebkitMaskImage: "radial-gradient(ellipse 75% 72% at 50% 50%, #000 30%, transparent 88%)",
      }}
    />

    {/* Top-left accent glow */}
    <div
      style={{
        position: "absolute",
        top: "-22%",
        left: "-14%",
        width: "62%",
        height: "62%",
        borderRadius: "50%",
        background: `radial-gradient(circle, ${glowA}22, transparent 68%)`,
        filter: "blur(40px)",
      }}
    />

    {/* Bottom-right accent glow */}
    <div
      style={{
        position: "absolute",
        bottom: "-24%",
        right: "-16%",
        width: "66%",
        height: "66%",
        borderRadius: "50%",
        background: `radial-gradient(circle, ${glowB}1f, transparent 68%)`,
        filter: "blur(46px)",
      }}
    />

    {/* Subtle vignette to keep focus centered */}
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 90% 85% at 50% 48%, transparent 55%, rgba(0,0,0,0.35) 100%)",
      }}
    />
  </AbsoluteFill>
);
