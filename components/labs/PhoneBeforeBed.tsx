"use client";

import { useState } from "react";
import { Smartphone } from "lucide-react";
import { Cite, Panel } from "@/components/labs/kit";
import LabObject from "@/components/three/LabObject";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useTrack } from "@/hooks/use-track";

/**
 * Melatonin lost in teens after an hour and after two hours of a bright screen
 * (Figueiro & Overington, reported in Nagare et al. 2019). Straight lines in
 * between are ours.
 */
const lowered = (minutes: number) =>
  Math.round(minutes <= 60 ? (minutes / 60) * 23 : 23 + ((minutes - 60) / 60) * 15);

function read(minutes: number) {
  if (minutes < 10) return "The signal comes on at full strength. Your body knows it's night.";
  if (minutes <= 40) return "A small dent. Most nights you won't notice it.";
  if (minutes <= 80) return "Your body is still saying it's night, just more quietly. Drifting off can get a little harder.";
  return "More than a third of the signal is gone. It's quieter, but it isn't off.";
}

export default function PhoneBeforeBed() {
  const [minutes, setMinutes] = useState(60);
  const down = lowered(minutes);
  const time = useTrack({ value: minutes, min: 0, max: 120, step: 5, onChange: setMinutes, text: `${minutes} minutes, melatonin ${down} percent lower` });

  return (
    <Panel
      title="Phone before bed"
      note="Melatonin is the chemical that tells your body it's night. Bright light turns it down. Slide the phone and watch."
    >
      <div className="phone">
        <div className="phone-sky">
          <div className="phone-moon"><LabObject id="moon" value={1 - down / 45} /></div>
          <p aria-live="polite">
            <strong className="round"><RollingNumber value={down} />% lower</strong>
            <span>melatonin after {minutes} minutes</span>
          </p>
        </div>
        <div className="phone-side">
          <div ref={time.track} className="rail">
            <i style={{ transform: `scaleX(${time.along})` }} />
            <button
              type="button"
              className="rail-grip"
              aria-label="Minutes on your phone before bed"
              style={{ left: `${time.along * 100}%` }}
              {...time.handle}
            >
              <Smartphone size={26} aria-hidden="true" />
            </button>
          </div>
          <div className="rail-ends"><span>Phone down</span><span>2 hours</span></div>
          <p className="phone-read">{read(minutes)}</p>
          <p className="aside">
            Light is only part of it. In one study, four hours of bright iPad reading every evening moved melatonin
            about 1.5 hours later, but people fell asleep only about 10 minutes later. What you&apos;re watching can keep you up too.
          </p>
          <p className="aside">
            What helps: put it down earlier, or turn the brightness way down. Night mode on its own doesn&apos;t seem to do much.
          </p>
        </div>
      </div>
      <p className="sources">
        <Cite cite="Teen numbers and night mode: Nagare et al., Lighting Res Technol 2019" url="https://pmc.ncbi.nlm.nih.gov/articles/PMC6561500" />
        <Cite cite="iPad study: Chang et al., PNAS 2015" url="https://pubmed.ncbi.nlm.nih.gov/25535358/" />
      </p>
    </Panel>
  );
}
