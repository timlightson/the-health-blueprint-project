"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { BedDouble, X } from "lucide-react";
import { ReceptorStudy } from "@/components/labs/SceneArt";
import { clamp, Facts, LabBanner, LabBody, LabShell, Panel, Science, Stage } from "@/components/labs/kit";
import { useMotionPresence } from "@/hooks/use-motion-presence";

const HALF_LIFE = 5;

const DRINKS = [
  { id: "coffee", label: "Coffee", mg: 95 },
  { id: "energy", label: "Energy drink", mg: 160 },
  { id: "tea", label: "Tea", mg: 47 },
  { id: "soda", label: "Soda", mg: 40 },
] as const;
type DrinkKind = (typeof DRINKS)[number]["id"];

function DrinkIcon({ kind, size = 25 }: { kind: DrinkKind; size?: number }) {
  if (kind === "energy") return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true"><rect x="7" y="3" width="14" height="22" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="m16 7-5 8h4l-2 7 6-9h-4z" fill="currentColor"/></svg>
  );
  if (kind === "tea") return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true"><path d="M5 9h15v7a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7zM20 11h2a3 3 0 0 1 0 6h-2" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M12 9c0-3 2-5 5-5-1 3-2 5-5 5Z" fill="currentColor"/></svg>
  );
  if (kind === "soda") return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true"><path d="m8 8 2 17h9l2-17zM7 8h15M16 8l2-5h4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M10 13h9" stroke="currentColor" strokeWidth="1.7"/></svg>
  );
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true"><path d="M5 8h15v8a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7zM20 11h2.5a3 3 0 0 1 0 6H20M9 4c0 2 2 2 2 4M15 4c0 2 2 2 2 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
  );
}

const H0 = 6;
const H1 = 24;
const PAD = { left: 28, right: 28, top: 92, bottom: 46 };
const HEIGHT = 380;

function fmtHour(h: number) {
  const hour = Math.floor(h) % 24;
  return `${hour % 12 || 12}${h % 1 ? ":30" : ""} ${hour >= 12 ? "PM" : "AM"}`;
}

interface Placed { id: number; mg: number; hour: number; kind: DrinkKind }
let seq = 1;

export default function CaffeineLab() {
  const [placed, setPlaced] = useState<Placed[]>([{ id: 1, mg: 95, hour: 15, kind: "coffee" }]);
  const [bed, setBed] = useState(22.5);
  const [width, setWidth] = useState(1000);
  const [said, setSaid] = useState("");
  const chart = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  const { ref: receptors, motionActive } = useMotionPresence<HTMLDivElement>();

  useEffect(() => {
    if (!chart.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, []);

  const level = (h: number) =>
    placed.reduce((sum, d) => sum + (h >= d.hour ? d.mg * 0.5 ** ((h - d.hour) / HALF_LIFE) : 0), 0);
  const atBed = Math.round(level(bed));
  const total = placed.reduce((sum, d) => sum + d.mg, 0);
  const top = Math.max(170, ...placed.map((d) => level(d.hour) * 1.06));
  const zone = atBed < 25 ? "Mostly cleared" : atBed < 75 ? "Still working" : "Wide awake chemistry";

  const x = (h: number) => PAD.left + ((h - H0) / (H1 - H0)) * (width - PAD.left - PAD.right);
  const y = (mg: number) => PAD.top + (1 - mg / top) * (HEIGHT - PAD.top - PAD.bottom);

  // Sample around each drink too, so the jump lands exactly on its hour.
  const hours = [
    ...Array.from({ length: (H1 - H0) * 4 + 1 }, (_, i) => H0 + i / 4),
    ...placed.flatMap((d) => [d.hour - 0.001, d.hour]),
  ].filter((h) => h >= H0).sort((a, b) => a - b);
  const line = hours.map((h, i) => `${i ? "L" : "M"}${x(h).toFixed(1)} ${y(level(h)).toFixed(1)}`).join("");

  const hourAt = (clientX: number) => {
    const box = chart.current!.getBoundingClientRect();
    return H0 + ((clientX - box.left - PAD.left) / (box.width - PAD.left - PAD.right)) * (H1 - H0);
  };
  const snap = (h: number, min: number, max: number) => clamp(Math.round(h * 2) / 2, min, max);

  /** Same drag and arrow keys for a drink and for the bed. */
  const handle = (hour: number, min: number, max: number, set: (h: number) => void) => ({
    role: "slider" as const,
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuenow": hour,
    "aria-valuetext": fmtHour(hour),
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      grab.current = hourAt(event.clientX) - hour;
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (grab.current !== null) set(snap(hourAt(event.clientX) - grab.current, min, max));
    },
    onPointerUp: () => (grab.current = null),
    onPointerCancel: () => (grab.current = null),
    onKeyDown: (event: KeyboardEvent) => {
      const to: Record<string, number> = { ArrowLeft: hour - 0.5, ArrowDown: hour - 0.5, ArrowRight: hour + 0.5, ArrowUp: hour + 0.5, Home: min, End: max };
      if (!(event.key in to)) return;
      event.preventDefault();
      set(snap(to[event.key], min, max));
    },
  });

  const add = (drink: (typeof DRINKS)[number]) => {
    // First open afternoon hour, so a new cup never hides under another one.
    const taken = new Set(placed.map((d) => d.hour));
    const hour = [15, 17, 13, 11, 9, 19, 7, 16, 14, 12, 10, 8, 18, 20].find((h) => !taken.has(h)) ?? 15;
    setPlaced((list) => [...list, { id: ++seq, mg: drink.mg, hour, kind: drink.id }]);
    setSaid(`${drink.label} added at ${fmtHour(hour)}. Drag it, or use the arrow keys.`);
  };
  const move = (id: number, hour: number) =>
    setPlaced((list) => list.map((d) => (d.id === id ? { ...d, hour } : d)));
  const remove = (id: number) => setPlaced((list) => list.filter((d) => d.id !== id));
  const nameOf = (kind: DrinkKind) => DRINKS.find((d) => d.id === kind)!.label;

  return (
    <LabShell lab="caffeine" badge={{ text: `${atBed} mg at bed` }}>
      <LabBanner
        lab="caffeine"
        title="It stays longer than the buzz"
        subtitle="Caffeine leaves in slow halves, not all at once. Add what you drank, drag it to when you had it, and see what's still working at bedtime."
        value={clamp(atBed / 120, 0, 1)}
        reading={`${atBed} mg still in you at ${fmtHour(bed)}`}
      />
      <LabBody>
        <Stage className="brew">
          <div className="brew-add" role="group" aria-label="Add a drink">
            {DRINKS.map((drink) => (
              <button key={drink.id} type="button" onClick={() => add(drink)}>
                <DrinkIcon kind={drink.id} size={30} />
                <span>{drink.label}</span>
                <small>{drink.mg} mg</small>
              </button>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">{said}</p>

          <div ref={chart} className="brew-chart" style={{ height: HEIGHT }}>
            <svg width={width} height={HEIGHT} role="img" aria-label={`Caffeine in your body from 6 AM to midnight. About ${atBed} milligrams left at ${fmtHour(bed)}.`}>
              <defs>
                <linearGradient id="brew-fill" x2="0" y2="1">
                  <stop stopColor="var(--lab-glow)" stopOpacity="0.5" />
                  <stop offset="1" stopColor="var(--lab-glow)" stopOpacity="0.04" />
                </linearGradient>
              </defs>
              <rect className="brew-night" x={x(bed)} y={PAD.top - 30} width={Math.max(0, x(H1) - x(bed))} height={HEIGHT - PAD.top - PAD.bottom + 30} rx="10" />
              <path d={`${line}L${x(H1)} ${y(0)}L${x(H0)} ${y(0)}Z`} fill="url(#brew-fill)" />
              <path className="brew-line" d={line} />
              <line className="brew-base" x1={x(H0)} x2={x(H1)} y1={y(0)} y2={y(0)} />
              <circle className="brew-left" cx={x(bed)} cy={y(level(bed))} r="8" />
              {[6, 9, 12, 15, 18, 21, 24].filter((h) => width > 560 || h % 6 === 0).map((h) => (
                <text key={h} x={x(h)} y={HEIGHT - 16} textAnchor={h === 6 ? "start" : h === 24 ? "end" : "middle"}>{fmtHour(h)}</text>
              ))}
            </svg>
            {placed.map((d) => (
              <button
                key={d.id}
                type="button"
                className="brew-cup"
                style={{ transform: `translate(${x(d.hour)}px, ${y(level(d.hour))}px)` }}
                aria-label={`${nameOf(d.kind)}, time you had it`}
                {...handle(d.hour, H0, H1 - 1, (h) => move(d.id, h))}
              >
                <DrinkIcon kind={d.kind} size={27} />
              </button>
            ))}
            <button
              type="button"
              className="brew-bed"
              style={{ transform: `translateX(${x(bed)}px)` }}
              aria-label="Bedtime"
              {...handle(bed, 19, 24, setBed)}
            >
              <span><BedDouble size={20} aria-hidden="true" /> {fmtHour(bed)}</span>
            </button>
          </div>

          {placed.length > 0 ? (
            <ul className="brew-list" aria-label="Drinks today">
              {placed.map((d) => (
                <li key={d.id}>
                  {nameOf(d.kind)}, {fmtHour(d.hour)}
                  <button type="button" onClick={() => remove(d.id)} aria-label={`Remove ${nameOf(d.kind)} at ${fmtHour(d.hour)}`}><X size={17} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="brew-empty">Nothing yet. Tap a drink to add it to your day.</p>
          )}
        </Stage>

        <Panel
          title={zone}
          note="Adenosine builds up all day and makes you sleepy, but only if it can land. Caffeine fits the same receptors, so it sits down first and blocks the signal."
        >
          <div ref={receptors} className={`receptors ${motionActive ? "is-motion-active" : ""}`}>
            <ReceptorStudy load={clamp(atBed / 120, 0, 1)} hasCaffeine={total > 0} />
          </div>
          <p className="aside">An illustration of the idea, at {fmtHour(bed)}. Real brains have far more than three receptors.</p>
        </Panel>

        <Facts
          items={[
            { value: "~5 hours", label: "to clear half of what you drank" },
            { value: "~10 hours", label: "until it's down to a quarter" },
            { value: "6 hours", label: "before bed, a big 400 mg dose still cut into sleep" },
          ]}
        />
        <Science
          intro="Caffeine works by blocking adenosine, the molecule that builds up while you're awake and makes you sleepy. It leaves in halves: about half is gone every five hours, then half of what's left. So an afternoon cup can still be blocking that signal near midnight."
          points={[
            { text: "Caffeine's half-life averages about 5 hours in healthy adults and varies with genetics.", cite: "Institute of Medicine, 2001", url: "https://www.ncbi.nlm.nih.gov/books/NBK223808/" },
            { text: "A 400 mg dose, even 6 hours before bed, measurably cut total sleep time.", cite: "Drake et al., J Clin Sleep Med 2013", url: "https://pubmed.ncbi.nlm.nih.gov/24235903/" },
            { text: "Pediatricians recommend that teens limit or avoid caffeine, partly because of sleep.", cite: "American Academy of Pediatrics, 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21624882/" },
          ]}
          note="A simplified model. How fast you really clear it depends on your body and what else you've had."
        />
      </LabBody>
    </LabShell>
  );
}
