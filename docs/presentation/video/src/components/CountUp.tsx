import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";

interface CountUpProps {
  to: number;
  from?: number;
  startFrame: number;
  durationInFrames: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  style?: React.CSSProperties;
}

export const CountUp: React.FC<CountUpProps> = ({
  to,
  from = 0,
  startFrame,
  durationInFrames,
  prefix = "",
  suffix = "",
  decimals = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const value = interpolate(
    frame,
    [startFrame, startFrame + durationInFrames],
    [from, to],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    }
  );

  const formatted =
    decimals === 0
      ? Math.floor(value).toLocaleString()
      : value.toFixed(decimals);

  return (
    <span style={style}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
