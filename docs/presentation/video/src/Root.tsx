import React from "react";
import { Composition } from "remotion";
import { Section01FrontPage } from "./compositions/Section01FrontPage";
import { Section02Introduction } from "./compositions/Section02Introduction";
import { Section03ProblemStatement } from "./compositions/Section03ProblemStatement";
import { Section04Objectives } from "./compositions/Section04Objectives";
import { Section05Solution } from "./compositions/Section05Solution";
import { Section06Architecture } from "./compositions/Section06Architecture";
import { Section07Impact } from "./compositions/Section07Impact";
import { Section08Entrepreneurship } from "./compositions/Section08Entrepreneurship";
import { Section09Demo } from "./compositions/Section09Demo";
import { Section10Outro } from "./compositions/Section10Outro";
import { FullVideo, FULL_VIDEO_DURATION } from "./compositions/FullVideo";
import { Thumbnail } from "./compositions/Thumbnail";
import { HighlightPricing, HighlightSmartBasket, HighlightAid, HighlightTech } from "./compositions/Highlights";
import { FPS, WIDTH, HEIGHT } from "./constants";

export const Root: React.FC = () => {
  return (
    <>
      <Composition id="FullVideo"                  component={FullVideo}                 durationInFrames={FULL_VIDEO_DURATION} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Thumbnail"                  component={Thumbnail}                 durationInFrames={1}    fps={FPS} width={1280} height={720} />
      <Composition id="Highlight-Pricing"          component={HighlightPricing}          durationInFrames={1}    fps={FPS} width={1280} height={720} />
      <Composition id="Highlight-SmartBasket"      component={HighlightSmartBasket}      durationInFrames={1}    fps={FPS} width={1280} height={720} />
      <Composition id="Highlight-Aid"              component={HighlightAid}              durationInFrames={1}    fps={FPS} width={1280} height={720} />
      <Composition id="Highlight-Tech"             component={HighlightTech}             durationInFrames={1}    fps={FPS} width={1280} height={720} />
      <Composition id="Section01-FrontPage"        component={Section01FrontPage}        durationInFrames={600}  fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section02-Introduction"     component={Section02Introduction}     durationInFrames={1500} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section03-ProblemStatement" component={Section03ProblemStatement} durationInFrames={2700} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section04-Objectives"       component={Section04Objectives}       durationInFrames={1650} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section05-Solution"         component={Section05Solution}         durationInFrames={2700} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section06-Architecture"     component={Section06Architecture}     durationInFrames={3750} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section07-Impact"           component={Section07Impact}           durationInFrames={2700} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section08-Entrepreneurship" component={Section08Entrepreneurship} durationInFrames={3600} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section09-Demo"             component={Section09Demo}             durationInFrames={5040} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Section10-Outro"            component={Section10Outro}            durationInFrames={600}  fps={FPS} width={WIDTH} height={HEIGHT} />
    </>
  );
};
