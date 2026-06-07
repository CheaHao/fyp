import React from "react";
import { Series } from "remotion";
import { Section01FrontPage } from "./Section01FrontPage";
import { Section02Introduction } from "./Section02Introduction";
import { Section03ProblemStatement } from "./Section03ProblemStatement";
import { Section04Objectives } from "./Section04Objectives";
import { Section05Solution } from "./Section05Solution";
import { Section06Architecture } from "./Section06Architecture";
import { Section07Impact } from "./Section07Impact";
import { Section08Entrepreneurship } from "./Section08Entrepreneurship";
import { Section09Demo } from "./Section09Demo";
import { Section10Outro } from "./Section10Outro";

// Total = 24840 frames @ 30fps = 828s = 13:48
// (§9 tightened to its clip lengths — no frozen tails, shorter demo)
export const SECTION_DURATIONS = {
  s1: 600, // 0:00 – 0:20
  s2: 1500, // 0:20 – 1:10
  s3: 2700, // 1:10 – 2:40
  s4: 1650, // 2:40 – 3:35
  s5: 2700, // 3:35 – 5:05
  s6: 3750, // 5:05 – 7:10
  s7: 2700, // 7:10 – 8:40
  s8: 3600, // 8:40 – 10:40
  s9: 5040, // 10:40 – 13:28
  s10: 600, // 13:28 – 13:48
} as const;

export const FULL_VIDEO_DURATION = Object.values(SECTION_DURATIONS).reduce(
  (a, b) => a + b,
  0
);

export const FullVideo: React.FC = () => {
  return (
    <Series>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s1}>
        <Section01FrontPage />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s2}>
        <Section02Introduction />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s3}>
        <Section03ProblemStatement />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s4}>
        <Section04Objectives />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s5}>
        <Section05Solution />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s6}>
        <Section06Architecture />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s7}>
        <Section07Impact />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s8}>
        <Section08Entrepreneurship />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s9}>
        <Section09Demo />
      </Series.Sequence>
      <Series.Sequence durationInFrames={SECTION_DURATIONS.s10}>
        <Section10Outro />
      </Series.Sequence>
    </Series>
  );
};
