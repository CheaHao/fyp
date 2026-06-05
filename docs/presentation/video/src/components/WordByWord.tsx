import React from "react";
import { interpolate, useCurrentFrame } from "remotion";

interface WordByWordProps {
  text: string;
  startFrame: number;
  framesPerWord?: number;
  style?: React.CSSProperties;
  wordStyle?: React.CSSProperties;
}

export const WordByWord: React.FC<WordByWordProps> = ({
  text,
  startFrame,
  framesPerWord = 7,
  style,
  wordStyle,
}) => {
  const frame = useCurrentFrame();
  const words = text.split(" ");

  return (
    <span style={{ display: "inline", ...style }}>
      {words.map((word, i) => {
        const wordStart = startFrame + i * framesPerWord;
        const opacity = interpolate(frame, [wordStart, wordStart + 6], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const y = interpolate(frame, [wordStart, wordStart + 6], [10, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity,
              transform: `translateY(${y}px)`,
              marginRight: "0.28em",
              ...wordStyle,
            }}
          >
            {word}
          </span>
        );
      })}
    </span>
  );
};
