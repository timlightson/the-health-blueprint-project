"use client";

import { useState } from "react";
import { Smartphone, Sun } from "lucide-react";
import { clamp, Facts, LabBanner, LabBody, LabShell, Panel, Science, Stage } from "@/components/labs/kit";
import { useTrack } from "@/hooks/use-track";

/**
 * How blurry the picture gets, 0 to 1. Our own scale, for direction only, so it
 * never reaches 0 and never appears as a number. No day outside removes the risk.
 */
const hazeFor = (balance: number) => 0.85 - 0.72 * balance;
const trendFor = (haze: number) => (haze < 0.38 ? "lower" : haze < 0.68 ? "in the middle" : "higher");

const TREND_NOTE: Record<string, string> = {
  higher: "Not much daylight here. In studies of kids, less time outside goes with more nearsightedness.",
  "in the middle": "More time outside nudges the trend down.",
  lower: "Lots of daylight pushes the trend down. It never gets to zero, because genes count too.",
};

const CHART = ["E", "F P", "T O Z", "L P E D"];

export default function VisionLab() {
  // 0 is a day of close-up work, 1 is a day with lots of daylight.
  const [balance, setBalance] = useState(0.28);
  const outdoor = +(balance * 4).toFixed(1);
  const near = +(12 - balance * 8).toFixed(1);
  const haze = hazeFor(balance);
  const trend = trendFor(haze);
  const day = useTrack({ value: balance, min: 0, max: 1, step: 0.025, onChange: setBalance, text: `${outdoor} hours outside, ${near} hours of close-up work. Risk trend: ${trend}` });

  const [spot, setSpot] = useState(62);
  const [found, setFound] = useState(false);
  const blind = useTrack({ value: spot, min: 0, max: 100, step: 0.5, onChange: (n) => setSpot(clamp(n, 24, 95)), text: `${Math.round(spot)} percent across` });

  return (
    <LabShell lab="vision" badge={{ text: `${outdoor} h outside` }}>
      <LabBanner
        lab="vision"
        title="Why the board gets blurry"
        subtitle="Nearsightedness runs in families, but your days matter too. Kids who spend more time outside are less likely to become nearsighted. Move the sun and see the pattern."
        value={1 - haze}
        reading={`Risk trend: ${trend}`}
      />
      <LabBody>
        <Stage className="sight">
          <div className="sight-chart" aria-hidden="true" style={{ filter: `blur(${(haze * 9).toFixed(1)}px)` }}>
            {CHART.map((row, i) => <span key={row} style={{ fontSize: `calc(var(--letter) * ${[1, 0.62, 0.42, 0.3][i]})` }}>{row}</span>)}
          </div>
          <div className="sight-day">
            <div className="sight-ends">
              <span><Smartphone size={20} aria-hidden="true" /> {near} hours up close</span>
              <span>{outdoor} hours outside <Sun size={20} aria-hidden="true" /></span>
            </div>
            <div ref={day.track} className="sight-track">
              <i style={{ transform: `scaleX(${balance})` }} />
              <button
                type="button"
                className="sight-sun"
                aria-label="Hours outside in a day"
                style={{ left: `${balance * 100}%` }}
                {...day.handle}
              >
                <Sun size={30} fill="currentColor" aria-hidden="true" />
              </button>
            </div>
            <p className="stage-note">{TREND_NOTE[trend]} This is the direction of the trend, not your own odds.</p>
          </div>
        </Stage>

        <Panel
          title="Find your blind spot"
          note={<>Cover your <b>left</b> eye and stare at the plus with your right. Without looking at the dot, slide it slowly toward the plus. Somewhere along the way, it vanishes.</>}
        >
          <div ref={blind.track} className="blind">
            <span aria-hidden="true">+</span>
            <button
              type="button"
              aria-label="Blind-spot dot"
              style={{ left: `${spot}%` }}
              {...blind.handle}
            />
          </div>
          <div className="blind-foot">
            <button type="button" className="button button-tint" aria-expanded={found} aria-controls="blind-why" onClick={() => setFound(true)}>
              It disappeared
            </button>
            <p id="blind-why" role="status">
              {found
                ? "That's where your optic nerve leaves the eye, about 15 degrees off center. There are no light sensors there. Your brain fills the hole with whatever surrounds it, so you never notice."
                : "Not working? Move closer to the screen. On a phone, hold it about 6 inches from your face."}
            </p>
          </div>
        </Panel>

        <Panel title="The 20-20-20 break" note="Every 20 minutes of close work, look at something about 20 feet away for 20 seconds. It may ease tired eyes. It hasn't been shown to prevent nearsightedness." />

        <Facts
          items={[
            { value: "Outside", label: "kids who get more time outdoors are less likely to become nearsighted" },
            { value: "~50%", label: "of the world is projected to be nearsighted by 2050" },
            { value: "15°", label: "is how far your blind spot sits from the center of your vision" },
          ]}
        />
        <Science
          intro="In a nearsighted eye, the eyeball is usually a little too long, so faraway images focus in front of the retina instead of on it. Genes matter a lot. Studies also link more time outdoors with less myopia in children. Why that works, and how much close-up work adds, are still open questions."
          points={[
            { text: "In a Sydney study, 12-year-olds who spent more time outdoors were less likely to be nearsighted. In 6-year-olds there was no clear link.", cite: "Rose et al., Ophthalmology 2008", url: "https://pubmed.ncbi.nlm.nih.gov/18294691/" },
            { text: "Adding 40 minutes of outdoor time at school cut the rate of new nearsightedness over 3 years.", cite: "He et al., JAMA 2015", url: "https://pubmed.ncbi.nlm.nih.gov/26372583/" },
            { text: "About half the world is projected to be nearsighted by 2050.", cite: "Holden et al., Ophthalmology 2016", url: "https://pubmed.ncbi.nlm.nih.gov/26875007/" },
          ]}
          note="The blur shows the direction of the trend, on a scale we made up. It is not a prediction about you."
        />
      </LabBody>
    </LabShell>
  );
}
