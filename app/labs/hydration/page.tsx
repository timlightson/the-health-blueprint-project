"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { GlassWater, Play, RotateCcw } from "lucide-react";
import ActivityGlyph from "@/components/labs/ActivityGlyph";
import { clamp, Facts, LabBanner, LabBody, LabShell, Panel, Science, Stage } from "@/components/labs/kit";
import LabObject from "@/components/three/LabObject";

// ─── Shared hydration model (evidence thresholds) ────────────────────────────
// Focus and mood measurably dip at 1–2% body-water loss; endurance falls off
// past ~2% (Ganio 2011; Armstrong 2012; Sawka ACSM 2007).
const zoneFor = (d: number) =>
  d < 1 ? { id: "good" as const, label: "Topped up" }
  : d < 2 ? { id: "warn" as const, label: "Slipping" }
  : { id: "bad" as const, label: "Running dry" };

// Words, not percentages: studies find the direction and roughly where it
// starts, but no per-percent rule exists to quote.
const moodAt = (d: number) => (d < 1 ? "Steady" : d < 2 ? "Dipping" : "Clearly worse");
const focusAt = (d: number) => (d < 1.5 ? "Steady" : d < 3 ? "Starting to slip" : "Clearly worse");
const enduranceAt = (d: number) => (d < 2 ? "Steady" : d < 3 ? "Starting to slip" : "Clearly worse");
const URINE = ["#F7F1C4", "#F3E896", "#EEDD68", "#E7CB42", "#DDB236", "#CC942C", "#B67723", "#9C5A1C"];

// ─── The Water Line — a day on your water, compressed to 75 seconds ─────────
// Drain rates are plausible per-hour sweat/urine losses for a ~150 lb teen:
// sitting in class is slow, PE and practice run ~1–2 L/hr of sweat
// (Sawka et al., ACSM 2007), which is roughly 1–1.5% of body mass per hour.
const DAY_START = 7;
const DAY_END = 22;
const SEC_PER_HOUR = 5;
const TICK_MS = 100;
const DRINK_RELIEF = 0.42; // one honest bottle-swig session
const DRINK_COOLDOWN = 2000;
const THIRST_AT = 1.5;

interface DayEvent { from: number; to: number; drain: number; label: string; icon: string }
const EVENTS: DayEvent[] = [
  { from: 7, to: 8, drain: 0.12, label: "Morning rush. You woke up already a little low.", icon: "breakfast" },
  { from: 8, to: 11, drain: 0.09, label: "Classes. Slow, quiet drain.", icon: "class" },
  { from: 11, to: 12, drain: 1.15, label: "PE. You're sweating hard.", icon: "sports" },
  { from: 12, to: 12.75, drain: 0.1, label: "Lunch. Easy chance to catch up.", icon: "lunch" },
  { from: 12.75, to: 14.5, drain: 0.09, label: "Afternoon classes.", icon: "class" },
  { from: 14.5, to: 15.5, drain: 0.5, label: "Hot walk home.", icon: "walk" },
  { from: 15.5, to: 17, drain: 0.1, label: "Homework at your desk.", icon: "homework" },
  { from: 17, to: 18.5, drain: 1.4, label: "Evening practice. Heavy sweat.", icon: "gym" },
  { from: 18.5, to: 22, drain: 0.08, label: "Dinner and winding down.", icon: "sleep" },
];
const eventAt = (h: number) => EVENTS.find((e) => h >= e.from && h < e.to) ?? EVENTS[EVENTS.length - 1];

const fmtClock = (h: number) => {
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  const ap = hh >= 12 ? "PM" : "AM";
  let d = hh % 12; if (d === 0) d = 12;
  return `${d}:${mm.toString().padStart(2, "0")} ${ap}`;
};

function gameGrade(pctGreen: number): { title: string; note: string } {
  if (pctGreen >= 0.85) return { title: "Never ran dry", note: "You drank before it mattered, which is the whole trick. Thirst never got ahead of you." };
  if (pctGreen >= 0.6) return { title: "Mostly topped up", note: "Solid. The sweaty stretches caught you, though. Drink before PE and practice, not after." };
  if (pctGreen >= 0.35) return { title: "The afternoon got you", note: "Classic pattern. You held on until the heat and practice stacked up, then spent hours in the dip." };
  return { title: "Bone dry", note: "You spent most of the day below the line, which is exactly where focus and mood quietly fall apart." };
}

type GamePhase = "intro" | "running" | "done";

function WaterLineGame() {
  const [phase, setPhase] = useState<GamePhase>("intro");
  const [simH, setSimH] = useState(DAY_START);
  const [deficit, setDeficit] = useState(0.4);
  const [coolUntil, setCoolUntil] = useState(0);
  const [drinks, setDrinks] = useState(0);
  const [thirstShown, setThirstShown] = useState(false);
  const [thirstAtClock, setThirstAtClock] = useState<string | null>(null);
  const stats = useRef({ green: 0, total: 0, worst: 0.4, hours: DAY_START, lastT: 0 });
  const timer = useRef<number | null>(null);

  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  useEffect(() => stop, []);

  const start = () => {
    stats.current = { green: 0, total: 0, worst: 0.4, hours: DAY_START, lastT: performance.now() };
    setSimH(DAY_START); setDeficit(0.4); setDrinks(0); setThirstShown(false); setThirstAtClock(null);
    setPhase("running");
    stop();
    // Wall-clock integration: browsers throttle intervals in hidden tabs, so
    // each tick advances by real elapsed time instead of a fixed step.
    timer.current = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1.5, (now - stats.current.lastT) / 1000); // seconds
      stats.current.lastT = now;
      const dSimH = dt / SEC_PER_HOUR;
      stats.current.hours = Math.min(DAY_END, stats.current.hours + dSimH);
      const ev = eventAt(stats.current.hours);
      setSimH(stats.current.hours);
      setDeficit((d) => {
        const nd = Math.min(5, d + ev.drain * dSimH);
        stats.current.total += dt;
        if (nd < 1) stats.current.green += dt;
        if (nd > stats.current.worst) stats.current.worst = nd;
        return nd;
      });
      if (stats.current.hours >= DAY_END) { stop(); setPhase("done"); }
    }, TICK_MS);
  };

  // Thirst lags on purpose here. It can fall behind during hard exercise.
  useEffect(() => {
    if (phase === "running" && !thirstShown && deficit >= THIRST_AT) {
      setThirstShown(true);
      setThirstAtClock((c) => c ?? fmtClock(simH)); // keep the FIRST time thirst hit
    }
  }, [deficit, phase, thirstShown, simH]);

  const drink = () => {
    if (phase !== "running" || Date.now() < coolUntil) return;
    setDeficit((d) => Math.max(0, d - DRINK_RELIEF));
    setDrinks((n) => n + 1);
    setCoolUntil(Date.now() + DRINK_COOLDOWN);
    if (deficit - DRINK_RELIEF < THIRST_AT) setThirstShown(false);
  };

  const zone = zoneFor(deficit);
  const ev = eventAt(simH);
  const pctDay = (simH - DAY_START) / (DAY_END - DAY_START);
  const pctGreen = stats.current.total ? stats.current.green / stats.current.total : 0;
  const grade = gameGrade(pctGreen);
  const cooling = Date.now() < coolUntil;

  return (
    <Stage>
      {phase === "intro" && (
        <div className="stage-center">
          <h2>Keep the bottle above the line.</h2>
          <p>
            One school day in 75 seconds. Class drains you slowly. PE and practice drain you fast. Drink at the right
            moments. The catch: when you sweat this hard, thirst can fall behind.
          </p>
          <button type="button" className="button button-glow" onClick={start}>
            <Play size={17} fill="currentColor" aria-hidden="true" /> Start the day
          </button>
        </div>
      )}

      {phase === "running" && (
        <div className="day">
          <div className="hud">
            <span className="tabular-nums">{fmtClock(simH)}</span>
            <span className={`zone is-${zone.id}`}>{zone.label}, down {deficit.toFixed(1)}%</span>
          </div>
          <div className="day-track" aria-hidden="true"><i style={{ transform: `scaleX(${pctDay})` }} /></div>
          <div className="day-scene">
            <div className="day-bottle">
              <LabObject id="hydration" value={clamp(1 - deficit / 4.2, 0, 1)} zoom={1.08} />
              <i className="day-line" aria-hidden="true"><span>1% down</span></i>
            </div>
            <div className="day-now">
              <ActivityGlyph kind={ev.icon} />
              <p>{ev.label}</p>
              {thirstShown && <p className="day-thirst" role="status">Now you feel it. Hard exercise can outrun your thirst.</p>}
            </div>
          </div>
          <button type="button" className="button button-glow day-drink" onClick={drink} aria-disabled={cooling}>
            <GlassWater size={20} aria-hidden="true" /> {cooling ? "Swallowing" : "Drink"}
          </button>
        </div>
      )}

      {phase === "done" && (
        <div className="stage-center">
          <strong className="figure round">{Math.round(pctGreen * 100)}%</strong>
          <p>of the day above the line</p>
          <h2 className="stage-verdict">{grade.title}</h2>
          <p>{grade.note}</p>
          <p className="stage-note">
            Worst dip {stats.current.worst.toFixed(1)}%. {drinks} {drinks === 1 ? "drink" : "drinks"}.
            {thirstAtClock && ` First thirst at ${thirstAtClock}.`}
            {stats.current.worst >= 2 && " At that level, studies find attention and coordination start to slip."}
          </p>
          <button type="button" className="button button-glow" onClick={start}>
            <RotateCcw size={17} aria-hidden="true" /> Run the day again
          </button>
        </div>
      )}
    </Stage>
  );
}

// ─── Sandbox: pour it yourself ───────────────────────────────────────────────
const MAX = 5;

function Sandbox() {
  const [deficit, setDeficit] = useState(0.5);
  const grab = useRef<{ y: number; from: number } | null>(null);
  const zone = zoneFor(deficit);
  const urineIdx = clamp(Math.round(deficit * 1.7), 0, 7);
  const note =
    deficit < 1 ? "You're fine here. Your body handles this much all day long."
    : deficit < 2 ? "Thirst is kicking in. Some studies find your mood starts to slip here too."
    : deficit < 4 ? "Now it shows. Focus fades, effort feels heavier, headaches creep in."
    : "Real trouble. Your heart rate climbs, thinking fogs, workouts fall apart.";

  const set = (value: number) => setDeficit(Math.round(clamp(value, 0, MAX) * 10) / 10);
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!grab.current) return;
    const height = event.currentTarget.clientHeight * 0.52;
    set(grab.current.from + ((event.clientY - grab.current.y) / height) * MAX);
  };
  const release = () => (grab.current = null);
  const onKeyDown = (event: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowUp: -0.1, ArrowRight: -0.1, ArrowDown: 0.1, ArrowLeft: 0.1, PageUp: -0.5, PageDown: 0.5 };
    if (event.key === "Home") set(0);
    else if (event.key === "End") set(MAX);
    else if (event.key in step) set(deficit + step[event.key]);
    else return;
    event.preventDefault();
  };

  return (
    <Panel title="Pour it yourself" note="Drag the water down. Each percent is a percent of your body weight, lost as water.">
      <div className="pour">
        <div
          className="pour-bottle"
          role="slider"
          tabIndex={0}
          aria-label="Body weight lost as water"
          aria-valuemin={0}
          aria-valuemax={MAX}
          aria-valuenow={deficit}
          aria-valuetext={`${deficit.toFixed(1)} percent lost. ${zone.label}`}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            grab.current = { y: event.clientY, from: deficit };
          }}
          onPointerMove={onPointerMove}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <LabObject id="hydration" value={1 - deficit / MAX} zoom={1.04} />
        </div>
        <div>
          <strong className={`pour-zone round is-${zone.id}`}>{deficit.toFixed(1)}% down</strong>
          <p className="pour-note">{note}</p>
          <dl className="trio">
            <div><dd>Mood</dd><dt>{moodAt(deficit)}</dt></div>
            <div><dd>Focus</dd><dt>{focusAt(deficit)}</dt></div>
            <div><dd>Endurance</dd><dt>{enduranceAt(deficit)}</dt></div>
          </dl>
          <p className="pour-label">The bathroom check</p>
          <div className="swatches" role="img" aria-label={`Urine color about ${urineIdx + 1} on a scale from 1, pale, to 8, dark`}>
            {URINE.map((color, i) => <i key={color} className={i === urineIdx ? "is-you" : ""} style={{ background: color }} />)}
          </div>
          <p className="pour-caption">Pale straw is the goal. Dark amber means you&apos;re behind.</p>
        </div>
      </div>
    </Panel>
  );
}

export default function HydrationLab() {
  return (
    <LabShell lab="hydration">
      <LabBanner
        lab="hydration"
        title="A little dry, a lot slower"
        subtitle="Play a full school day on your water and try to stay ahead of thirst. Then grab the bottle and see what each percent costs."
      />
      <LabBody>
        <WaterLineGame />
        <Sandbox />
        <Facts
          items={[
            { value: "~60%", label: "of your body is water" },
            { value: "1 to 2%", label: "of your body weight lost as water is enough to dent your mood" },
            { value: "Sweating?", label: "Thirst alone may not keep up with hard exercise" },
          ]}
        />
        <Science
          intro="Your brain is about three-quarters water. Lose enough and your blood volume drops, so your heart and your cooling system work harder. On a normal day, thirst handles this well. During hard exercise, it can fall behind."
          points={[
            { text: "Losing about 1.5% of body weight in water made young men more tired and worse at tests of attention and working memory.", cite: "Ganio et al., Br J Nutr 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21736786/" },
            { text: "In young women, losing about 1.4% hurt mood and made tasks feel harder. Most thinking tests held steady.", cite: "Armstrong et al., J Nutr 2012", url: "https://pubmed.ncbi.nlm.nih.gov/22190027/" },
            { text: "Around 2% is where endurance clearly starts to fall off.", cite: "Sawka et al., ACSM Position Stand 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17277604/" },
            { text: "Exercise can sweat out half a liter to 2 liters an hour, which is why practice drains you so much faster than class.", cite: "Sawka et al., ACSM Position Stand 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17277604/" },
            { text: "During exercise, drinking only when you feel thirsty may not replace everything you sweat out.", cite: "Popkin et al., Nutr Rev 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20646222/" },
          ]}
          note="Urine color is a rough cue, not a diagnosis."
        />
      </LabBody>
    </LabShell>
  );
}
