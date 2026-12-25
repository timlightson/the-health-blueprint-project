"use client";

import { useState, useRef, useEffect } from "react";
import { Play, RotateCcw } from "lucide-react";
import ActivityGlyph from "@/components/labs/ActivityGlyph";
import { Facts, LabBanner, LabBody, LabShell, Panel, Science } from "@/components/labs/kit";
import { playTone, beep, fmtHz, type Tone } from "@/components/labs/audio";
import PitchMatch from "@/components/labs/PitchMatch";
import LabObject from "@/components/three/LabObject";

const GLYPHS = ["talk", "traffic", "earbuds", "concert", "siren"];

// ─── High-frequency hearing test ────────────────────────────────────────────
// The highest tone you can still hear. No ages attached: a phone speaker can set
// the limit just as easily as an ear can.
const FREQS = [8000, 10000, 12000, 14000, 15000, 16000, 17000, 18000, 19000, 20000];

function rangeRead(hz: number): string {
  if (hz >= 18000) return "That's the very top of human hearing.";
  if (hz >= 15000) return "That's high. Lots of adults can't hear this one.";
  if (hz >= 12000) return "Solid. Cheap speakers often give up around here too.";
  return "Lower than most. Try headphones, or a real hearing test if you're curious.";
}

// ─── Safe-listening (NIOSH) ─────────────────────────────────────────────────
const LEVELS = [
  { label: "Normal talk", db: 60 },
  { label: "City traffic", db: 85 },
  { label: "Loud earbuds", db: 100 },
  { label: "Rock concert", db: 110 },
  { label: "Siren up close", db: 120 },
];
const safeSeconds = (db: number) => 8 * 3600 * Math.pow(2, (85 - db) / 3);
function fmtTime(s: number) {
  if (s >= 24 * 3600) return "all day";
  if (s >= 3600) { const h = Math.floor(s / 3600), m = Math.round((s - h * 3600) / 60); return h >= 6 ? `${h} hr` : m ? `${h} hr ${m} min` : `${h} hr`; }
  if (s >= 60) return `${Math.round(s / 60)} min`;
  return `${Math.max(1, Math.round(s))} sec`;
}

export default function SoundLab() {
  const [phase, setPhase] = useState<"intro" | "testing" | "done">("intro");
  const [idx, setIdx] = useState(0);
  const [limit, setLimit] = useState<number | null>(null);
  const toneRef = useRef<Tone | null>(null);

  const stopTone = () => { toneRef.current?.stop(); toneRef.current = null; };
  useEffect(() => () => stopTone(), []);

  const playAt = (i: number) => {
    stopTone();
    toneRef.current = playTone(FREQS[i], 0.1);
  };
  const startTest = () => { setPhase("testing"); setIdx(0); setLimit(null); playAt(0); };
  const hearIt = () => {
    const heard = FREQS[idx];
    setLimit(heard);
    if (idx >= FREQS.length - 1) { stopTone(); setPhase("done"); }
    else { const n = idx + 1; setIdx(n); playAt(n); }
  };
  const silence = () => { stopTone(); setPhase("done"); };
  const reset = () => { stopTone(); setPhase("intro"); setLimit(null); setIdx(0); };

  const [selDb, setSelDb] = useState(100);
  const safe = safeSeconds(selDb);
  const zone = selDb < 80 ? { label: "Easy on your ears", tone: "good" } : selDb < 92 ? { label: "Turn it down soon", tone: "warn" } : { label: "Damage zone", tone: "bad" };

  return (
    <LabShell lab="sound" badge={limit ? { text: `${fmtHz(limit)} top` } : undefined}>
      <LabBanner
        lab="sound"
        title="How good is your ear?"
        subtitle="Hear a tone, hold it in your head, rebuild it by touch. Then find the top of your hearing, and see how fast loud gets dangerous."
      />
      <LabBody>
        <PitchMatch />

        <Panel
          title="How long before it's risky?"
          note="Damage is volume times time. Pick a sound to see how long it takes to use up a full day's limit for workers."
        >
          <div className="loud">
            <div className="loud-list">
              {LEVELS.map((level, i) => (
                <button key={level.db} type="button" aria-pressed={level.db === selDb} onClick={() => setSelDb(level.db)}>
                  <ActivityGlyph kind={GLYPHS[i]} />
                  <span>{level.label}</span>
                  <b>{level.db} dB</b>
                </button>
              ))}
            </div>
            <div className="loud-tile" data-object-scope>
              <div className="loud-object"><LabObject id="sound" value={(selDb - 50) / 70} zoom={1.05} /></div>
              <p aria-live="polite">
                <strong className="round">{fmtTime(safe)}</strong>
                <span className={`is-${zone.tone}`}>{zone.label}</span>
              </p>
            </div>
          </div>
        </Panel>

        <Panel title="How high can you hear?" note="Headphones help. Start quiet: these climb into a high, thin whine.">
          <div className="ceiling">
            <div className="ceiling-bars" aria-hidden="true">
              {FREQS.map((hz, i) => (
                <i key={hz} className={phase === "testing" && i === idx ? "is-now" : limit && hz <= limit ? "is-heard" : ""} style={{ height: `${26 + i * 8.2}%` }} />
              ))}
            </div>
            <div className="ceiling-talk">
              {phase === "intro" && (
                <button type="button" className="button button-ink" onClick={startTest}><Play size={17} fill="currentColor" aria-hidden="true" /> Start the test</button>
              )}
              {phase === "testing" && (
                <>
                  <strong className="round" aria-live="polite">{fmtHz(FREQS[idx])}</strong>
                  <p>Tone {idx + 1} of {FREQS.length}. Hear anything?</p>
                  <div className="ceiling-actions">
                    <button type="button" className="button button-ink" onClick={hearIt}>I hear it</button>
                    <button type="button" className="button button-quiet" onClick={silence}>Nothing</button>
                  </div>
                </>
              )}
              {phase === "done" && (
                <>
                  <strong className="round">{limit ? fmtHz(limit) : "No tone"}</strong>
                  <p>{limit ? `${rangeRead(limit)} Speakers and volume change this a lot, so treat it as a fun estimate.` : "Turn the volume up a little and try again."}</p>
                  <button type="button" className="button button-quiet" onClick={reset}><RotateCcw size={17} aria-hidden="true" /> Run it again</button>
                </>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Check both sides" note="A quick beep in each ear. They should sound the same.">
          <div className="sides">
            {[{ label: "Left", pan: -1 }, { label: "Both", pan: 0 }, { label: "Right", pan: 1 }].map((side) => (
              <button key={side.label} type="button" className="button button-tint" onClick={() => beep(660, 700, 0.14, side.pan)}>{side.label}</button>
            ))}
          </div>
        </Panel>

        <Facts
          items={[
            { value: "20 kHz", label: "is about the top of fresh, young hearing" },
            { value: "+3 dB", label: "doubles the sound energy hitting your ears" },
            { value: "1 in 6", label: "US teens had signs of noise damage on a hearing test" },
          ]}
        />
        <Science
          intro="Thousands of tiny hair cells in your inner ear catch sound, lined up from high pitches to low. The high-pitch cells sit first in line and wear out first, from age and from loud sound. That's why the top of your range drops over your life, so older ears usually stop hearing the highest tones first."
          points={[
            { text: "High-frequency hearing declines steadily with age.", cite: "Rodriguez Valiente et al., Int J Audiol 2014", url: "https://pubmed.ncbi.nlm.nih.gov/24749665/" },
            { text: "The workplace limit is 85 dBA for 8 hours, and every extra 3 dB cuts the time in half. It was set for adult workers, so treat it as a ceiling, not a safe zone.", cite: "NIOSH, Occupational Noise Exposure 1998", url: "https://stacks.cdc.gov/view/cdc/6376" },
            { text: "As many as 17% of US teens, about 1 in 6, have hearing test results that suggest noise damage.", cite: "Henderson et al., Pediatrics 2011, via NIDCD", url: "https://www.nidcd.nih.gov/health/noise-induced-hearing-loss" },
          ]}
          note="Tones depend on your device and volume. This is for curiosity, not a diagnosis."
        />
      </LabBody>
    </LabShell>
  );
}
