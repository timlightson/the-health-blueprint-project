"use client";

import { useMemo, useState } from "react";
import BodyClock from "@/components/labs/BodyClock";
import BuildYourDay, { curveFor, E_MAX, fmtTime, INITIAL_PLACED, START_H, STEP, type Placed } from "@/components/labs/BuildYourDay";
import { LabBanner, LabBody, LabShell, Panel, Science } from "@/components/labs/kit";
import SportsGrid from "@/components/labs/SportsGrid";
import { RollingNumber } from "@/components/ui/rolling-number";

const SLEEP_HOURS = 8;

// Energy 0–E_MAX mapped to a friendly 0–100 percentage.
const pct = (e: number) => Math.max(0, Math.min(100, Math.round((e / E_MAX) * 100)));

const CRASH_TH = 0.42;

interface Readouts {
  peakT: number;
  peakLo: number;
  peakHi: number;
  peakVal: number;
  minT: number;
  lowVal: number;
  crashes: number;
  avg: number;
}

function energyReadouts(curve: number[]): Readouts {
  const n = curve.length;
  const tAt = (i: number) => START_H + i * STEP;
  let minI = 0;
  let maxI = 0;
  for (let i = 1; i < n; i++) {
    if (curve[i] < curve[minI]) minI = i;
    if (curve[i] > curve[maxI]) maxI = i;
  }
  // Peak window: contiguous run within 0.05 of the peak.
  const peakVal = curve[maxI];
  const thr = peakVal - 0.05;
  let lo = maxI;
  let hi = maxI;
  while (lo > 0 && curve[lo - 1] >= thr) lo--;
  while (hi < n - 1 && curve[hi + 1] >= thr) hi++;
  if (hi - lo < 2) {
    lo = Math.max(0, maxI - 2);
    hi = Math.min(n - 1, maxI + 2);
  }
  // Crashes: prominent local minima below the "tired" threshold.
  let crashes = 0;
  const W = 4;
  let i = W;
  while (i < n - W) {
    let isMin = true;
    for (let k = 1; k <= W; k++) {
      if (curve[i] > curve[i - k] + 1e-6 || curve[i] > curve[i + k] + 1e-6) {
        isMin = false;
        break;
      }
    }
    if (isMin && curve[i] < CRASH_TH) {
      let priorMax = curve[i];
      for (let k = 1; k <= 12 && i - k >= 0; k++) priorMax = Math.max(priorMax, curve[i - k]);
      if (priorMax - curve[i] >= 0.1) {
        crashes++;
        i += 8;
        continue;
      }
    }
    i++;
  }
  const avg = curve.reduce((a, b) => a + b, 0) / n;
  return { peakT: tAt(maxI), peakLo: tAt(lo), peakHi: tAt(hi), peakVal, minT: tAt(minI), lowVal: curve[minI], crashes, avg };
}

export default function EnergyLab() {
  const [placed, setPlaced] = useState<Placed[]>(INITIAL_PLACED);
  const read = useMemo(() => energyReadouts(curveFor(placed, SLEEP_HOURS)), [placed]);
  const average = pct(read.avg);
  const low = pct(read.lowVal);

  return (
    <LabShell lab="energy" badge={{ text: `${average}% average` }}>
      <LabBanner
        lab="energy"
        title="Your day, in energy"
        subtitle="Build a day out of the things you really do. The battery shows how much you'd have left on average."
        value={read.avg / E_MAX}
        reading={`${average}% charged, on average`}
      />
      <LabBody>
        <Panel
          title="Build your day"
          note={
            read.crashes === 0
              ? `Steady. No real crash today, and you're freshest from ${fmtTime(read.peakLo)} to ${fmtTime(read.peakHi)}.`
              : `Your low point lands around ${fmtTime(read.minT)}. Keep the hard stuff away from it.`
          }
          aside={
            <dl className="day-reads">
              <div><dt className="round"><RollingNumber value={pct(read.peakVal)} />%</dt><dd>at your best</dd></div>
              <div><dt className="round"><RollingNumber value={low} />%</dt><dd>at your lowest</dd></div>
              <div><dt className="round"><RollingNumber value={read.crashes} /></dt><dd>{read.crashes === 1 ? "crash" : "crashes"}</dd></div>
            </dl>
          }
        >
          <BuildYourDay sleepHours={SLEEP_HOURS} placed={placed} setPlaced={setPlaced} />
          <p className="aside">A model that shows how activities stack up. The amounts are our estimates, not measurements of you.</p>
        </Panel>

        <section className="lab-section">
          <header>
            <h2>Your three energy engines</h2>
            <p>Every sport runs on the same three, just tuned differently. Pick yours and watch them fire, hand off, and recover.</p>
          </header>
          <SportsGrid />
        </section>

        <Panel
          title="The body clock"
          note="Your energy isn't random. It rides a 24-hour clock that light sets every day. Drag the hand to any hour and see what your body is up to."
        >
          <BodyClock />
        </Panel>

        <Science
          intro="Your brain is about 2% of your body weight but burns about 20% of your energy at rest. Food, sleep, light and what you did an hour ago all change how much of that energy feels available."
          points={[
            { text: "Across 45 studies, breakfast helped kids' attention, memory and planning that same morning. The effect was modest, and clearest in kids who weren't getting enough food.", cite: "Adolphus et al., Adv Nutr 2016", url: "https://pubmed.ncbi.nlm.nih.gov/27184287/" },
            { text: "About 73% of US high schoolers don't eat breakfast every day.", cite: "CDC YRBS, 2023", url: "https://www.cdc.gov/yrbs/media/pdf/2023/2023_National_YRBS_Data_Users_Guide508.pdf" },
            { text: "Kids aged 6 to 11 lost less attention and memory over the morning after a slow-digesting cereal than a fast one. Other studies find no difference, so this one isn't settled.", cite: "Ingwersen et al., Appetite 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17224202/" },
            { text: "In a trial with 154 students, eating or skipping lunch made no clear difference to thinking 90 minutes later. Eat because you're hungry.", cite: "Schröder et al., 2016", url: "https://pubmed.ncbi.nlm.nih.gov/27608921/" },
            { text: "Caffeine's half-life averages about 5 hours, so a bit over 40% of a 3 PM energy drink is still in you at 9 PM.", cite: "Institute of Medicine, 2001", url: "https://www.ncbi.nlm.nih.gov/books/NBK223808/" },
            { text: "The afternoon dip is part of your daily rhythm. It shows up even when people skip lunch.", cite: "Monk, Clin Sports Med 2005", url: "https://pubmed.ncbi.nlm.nih.gov/15892914/" },
          ]}
        />
      </LabBody>
    </LabShell>
  );
}
