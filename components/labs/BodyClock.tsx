"use client";

import { useState, useRef, useEffect } from "react";
import { Smartphone, Sun } from "lucide-react";
import { Cite } from "@/components/labs/kit";

// ─── The Body Clock: a universal circadian dial. No personal input. ──────────────
//
// A 24-hour radial exhibit. Midnight at top, 6 AM right, noon bottom, 6 PM left.
// The outer ring is alertness (the headline). Three faint inner loops are the
// drivers: core body temperature, melatonin, and cortisol. Drag the hand to read
// any hour. Two light levers bend the whole pattern the way real light does.

const SZ = 440;
const C = 220;
const R_OUT = 196;        // alertness ring outer
const R_IN_RING = 158;    // alertness ring inner
const R_CURVE_MIN = 98;   // driver loop radius at level 0
const R_CURVE_MAX = 150;  // driver loop radius at level 1
const HUB_R = 92;         // center plaque
const HAND_FROM = 98;
const HAND_TO = 192;
const R_LABEL = 210;
const TAU = Math.PI * 2;

const TEMP_COL = "#c8431a";
const MEL_COL = "#6a3fd6";
const CORT_COL = "#0b6fb0";

// ─── Geometry ────────────────────────────────────────────────────────────────────

function wrap24(h: number) {
  return ((h % 24) + 24) % 24;
}
const ang = (h: number) => (h / 24) * TAU; // radians from top, clockwise
function pt(h: number, r: number): [number, number] {
  return [C + r * Math.sin(ang(h)), C - r * Math.cos(ang(h))];
}
function annularSector(h0: number, h1: number, ri: number, ro: number): string {
  const [x0o, y0o] = pt(h0, ro);
  const [x1o, y1o] = pt(h1, ro);
  const [x1i, y1i] = pt(h1, ri);
  const [x0i, y0i] = pt(h0, ri);
  return `M ${x0o.toFixed(2)} ${y0o.toFixed(2)} A ${ro} ${ro} 0 0 1 ${x1o.toFixed(2)} ${y1o.toFixed(2)} L ${x1i.toFixed(2)} ${y1i.toFixed(2)} A ${ri} ${ri} 0 0 0 ${x0i.toFixed(2)} ${y0i.toFixed(2)} Z`;
}

// ─── Driver model (natural state, clock hour → level 0..1) ───────────────────────

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function gauss(h: number, center: number, width: number) {
  let d = Math.abs(wrap24(h - center));
  if (d > 12) d = 24 - d;
  return Math.exp(-(d * d) / (2 * width * width));
}

// Core temp: nadir ~04:30, peak ~18:30, falls faster than it rises (asymmetric).
function tempLevelNat(h: number) {
  h = wrap24(h);
  if (h >= 4.5 && h <= 18.5) {
    const f = (h - 4.5) / 14;
    return (1 - Math.cos(Math.PI * f)) / 2;
  }
  const hh = h < 4.5 ? h + 24 : h;
  const f = (hh - 18.5) / 10;
  return (1 + Math.cos(Math.PI * f)) / 2;
}
const tempF = (level: number) => 97.5 + 1.5 * level; // ~1.5°F daily swing: nadir 97.5°F, peak 99.0°F

// Melatonin: ~0 through the day, onset ~21:00, peak ~02:30–04:00, cleared ~07:30.
function melLevelNat(h: number) {
  const x = wrap24(h - 21); // hours since onset
  if (x >= 10.5) return 0;
  const rise = smoothstep(0, 5.5, x);
  const fall = 1 - smoothstep(7, 10.5, x);
  return Math.max(0, Math.min(rise, fall));
}

// Cortisol: trough ~02:00, sharp morning rise, peak ~07:45, declines across the day.
function cortLevelNat(h: number) {
  h = wrap24(h);
  if (h >= 2 && h <= 7.75) {
    const f = (h - 2) / 5.75;
    return 0.06 + 0.94 * ((1 - Math.cos(Math.PI * f)) / 2);
  }
  const hh = h < 2 ? h + 24 : h;
  const f = (hh - 7.75) / 18.25;
  return 0.06 + 0.94 * ((1 + Math.cos(Math.PI * f)) / 2);
}

// Alertness (derived): wake inertia, late-morning peak, afternoon dip, evening
// wake-maintenance rise, steep fall after ~21:30, low overnight.
const ALERT_PTS: [number, number][] = [
  [0, 0.18], [2, 0.10], [4.5, 0.06], [6.5, 0.18], [7.5, 0.40], [9, 0.72],
  [10.5, 0.88], [12.5, 0.80], [14.5, 0.58], [15.5, 0.55], [17, 0.70],
  [19, 0.82], [20.5, 0.74], [21.5, 0.55], [22.5, 0.38], [23.5, 0.24],
];
function alertNatRaw(h: number) {
  h = wrap24(h);
  const n = ALERT_PTS.length;
  for (let i = 0; i < n; i++) {
    const h0 = ALERT_PTS[i][0];
    const h1 = i < n - 1 ? ALERT_PTS[i + 1][0] : 24;
    if (h >= h0 && h <= h1) {
      const v0 = ALERT_PTS[i][1];
      const v1 = i < n - 1 ? ALERT_PTS[i + 1][1] : ALERT_PTS[0][1];
      const f = h1 === h0 ? 0 : (h - h0) / (h1 - h0);
      const e = (1 - Math.cos(Math.PI * f)) / 2;
      return v0 + (v1 - v0) * e;
    }
  }
  return ALERT_PTS[0][1];
}

// Alertness → color (teal sharp → amber dipping → deep dark sleepy).
const A_STOPS: [number, [number, number, number]][] = [
  [0.0, [11, 26, 43]],
  [0.2, [44, 42, 92]],
  [0.4, [140, 66, 20]],
  [0.56, [217, 119, 6]],
  [0.74, [13, 148, 136]],
  [1.0, [45, 212, 191]],
];
function alertColor(l: number) {
  l = Math.max(0, Math.min(1, l));
  for (let i = 0; i < A_STOPS.length - 1; i++) {
    const [p0, c0] = A_STOPS[i];
    const [p1, c1] = A_STOPS[i + 1];
    if (l <= p1) {
      const f = (l - p0) / (p1 - p0);
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
      return `rgb(${r},${g},${b})`;
    }
  }
  return "rgb(45,212,191)";
}

function verdict(l: number): { label: string; col: string } {
  if (l >= 0.78) return { label: "Sharp", col: "#0c7a50" };
  if (l >= 0.62) return { label: "Steady", col: "#0c7a50" };
  if (l >= 0.46) return { label: "Dipping", col: "#a05200" };
  if (l >= 0.3) return { label: "Foggy", col: "#a05200" };
  return { label: "Sleepy", col: "#4450c8" };
}

function whyFor(ih: number) {
  if (ih < 4.5) return "Melatonin's near its peak and your core temp is bottoming out. Your body is built to be dead asleep right now.";
  if (ih < 6.5) return "Core temp is at its lowest and just starting to climb. Cortisol is ramping up to get you ready to wake, but you're not there yet.";
  if (ih < 9) return "Cortisol is near its daily high, but you may still feel groggy. That heavy feeling is sleep inertia. It usually lifts within about 30 minutes, longer if you're short on sleep.";
  if (ih < 12) return "Cortisol is high, core temp is climbing, and melatonin's been gone for hours. This is about the sharpest your brain gets all day.";
  if (ih < 16) return "Core temp's still high but the morning cortisol push is long gone. This dip is scheduled, not you slacking.";
  if (ih < 20.5) return "Core temp peaks now, which quietly props your alertness back up. This is the wake-maintenance zone, a kind of second wind before night.";
  return "Melatonin is switching on and core temp is starting to drop. Your body is beginning the slow handoff into sleep.";
}

function fmtClock(h: number) {
  h = wrap24(h);
  let hh = Math.floor(h + 1e-6);
  let m = Math.round((h - hh) * 60);
  if (m === 60) { m = 0; hh = wrap24(hh + 1); }
  const ap = hh < 12 ? "AM" : "PM";
  let h12 = hh % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${ap}`;
}

// ─── Smoothly tween the lever parameters when a toggle flips ──────────────────────

interface Params { shift: number; melMult: number; mornBoost: number; inertiaDrop: number }

function useTweenParams(target: Params): Params {
  const [val, setVal] = useState<Params>(target);
  const fromRef = useRef<Params>(target);
  const rafRef = useRef<number | null>(null);
  const key = `${target.shift},${target.melMult},${target.mornBoost},${target.inertiaDrop}`;

  useEffect(() => {
    const from = { ...fromRef.current };
    let start: number | null = null;
    const run = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min(1, (ts - start) / 600);
      const e = 1 - (1 - p) ** 3;
      const cur: Params = {
        shift: from.shift + (target.shift - from.shift) * e,
        melMult: from.melMult + (target.melMult - from.melMult) * e,
        mornBoost: from.mornBoost + (target.mornBoost - from.mornBoost) * e,
        inertiaDrop: from.inertiaDrop + (target.inertiaDrop - from.inertiaDrop) * e,
      };
      fromRef.current = cur;
      setVal(cur);
      if (p < 1) rafRef.current = requestAnimationFrame(run);
      else fromRef.current = target;
    };
    rafRef.current = requestAnimationFrame(run);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return val;
}

// ─── Component ────────────────────────────────────────────────────────────────────

export default function BodyClock() {
  const [morning, setMorning] = useState(false);
  const [screens, setScreens] = useState(false);
  const [handH, setHandH] = useState(15); // 3 PM by default, sits in the afternoon dip
  const svgRef = useRef<SVGSVGElement>(null);

  const target: Params = {
    shift: (morning ? -0.83 : 0) + (screens ? 1.5 : 0),
    melMult: screens ? 0.5 : 1,
    mornBoost: morning ? 0.07 : 0,
    inertiaDrop: screens ? 0.07 : 0,
  };
  const p = useTweenParams(target);

  // Effective drivers under the current light conditions.
  const temp = (h: number) => tempLevelNat(h - p.shift);
  const mel = (h: number) => Math.max(0, Math.min(1, melLevelNat(h - p.shift) * p.melMult));
  const cort = (h: number) => cortLevelNat(h - p.shift);
  const alert = (h: number) => {
    let a = alertNatRaw(h - p.shift);
    a += p.mornBoost * gauss(h, 8, 2.2);
    a -= p.inertiaDrop * gauss(h, 7.5, 1.8);
    return Math.max(0, Math.min(1, a));
  };

  // ── Pointer → hour (drag the hand) ──
  const hourFromEvent = (clientX: number, clientY: number): number | null => {
    const el = svgRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * SZ - C;
    const y = ((clientY - r.top) / r.height) * SZ - C;
    let theta = Math.atan2(x, -y);
    if (theta < 0) theta += TAU;
    const h = (theta / TAU) * 24;
    return wrap24(Math.round(h * 4) / 4); // snap to 15 min
  };
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const apply = (cx: number, cy: number) => {
      const h = hourFromEvent(cx, cy);
      if (h !== null) setHandH(h);
    };
    apply(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => apply(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // ── Geometry for render ──
  const ringSegs = Array.from({ length: 24 }, (_, h) => {
    const gap = 0.06;
    const mid = h + 0.5;
    return { d: annularSector(h + gap, h + 1 - gap, R_IN_RING, R_OUT), col: alertColor(alert(mid)) };
  });

  const curvePath = (fn: (h: number) => number) => {
    const steps = 96;
    let s = "";
    for (let i = 0; i <= steps; i++) {
      const h = (i / steps) * 24;
      const r = R_CURVE_MIN + fn(h) * (R_CURVE_MAX - R_CURVE_MIN);
      const [x, y] = pt(h, r);
      s += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    return s + "Z";
  };

  const [handX, handY] = pt(handH, HAND_TO);
  const [handX0, handY0] = pt(handH, HAND_FROM);

  // ── Hub readout (effective state at the hand) ──
  const internalH = wrap24(handH - p.shift);
  const tL = temp(handH);
  const tRising = temp(handH + 0.25) > tL;
  const mOn = mel(handH) > 0.12;
  const cRising = cort(handH + 0.25) > cort(handH);
  const aL = alert(handH);
  const v = verdict(aL);

  const labels: [number, string][] = [[0, "12a"], [6, "6a"], [12, "12p"], [18, "6p"]];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const by = e.shiftKey ? 1 : 0.25;
    const to: Record<string, number> = { ArrowRight: handH + by, ArrowUp: handH + by, ArrowLeft: handH - by, ArrowDown: handH - by };
    if (!(e.key in to)) return;
    e.preventDefault();
    setHandH(wrap24(to[e.key]));
  };

  return (
    <div className="dial-wrap">
      <div>
        <svg
          ref={svgRef}
          className="dial"
          viewBox={`0 0 ${SZ} ${SZ}`}
          role="slider"
          tabIndex={0}
          aria-label="Hour of the day"
          aria-valuemin={0}
          aria-valuemax={24}
          aria-valuenow={handH}
          aria-valuetext={`${fmtClock(handH)}, ${v.label}. Temperature ${tRising ? "rising" : "falling"}, melatonin ${mOn ? "on" : "off"}, cortisol ${cRising ? "rising" : "falling"}.`}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
        >
          {ringSegs.map((seg, i) => <path key={i} d={seg.d} fill={seg.col} />)}
          <path d={curvePath(temp)} fill="none" stroke={TEMP_COL} strokeWidth="3" />
          <path d={curvePath(cort)} fill="none" stroke={CORT_COL} strokeWidth="3" />
          <path d={curvePath(mel)} fill="none" stroke={MEL_COL} strokeWidth="3" />
          {labels.map(([h, txt]) => {
            const [lx, ly] = pt(h, R_LABEL);
            return <text key={h} x={lx} y={ly} className="dial-hour">{txt}</text>;
          })}
          <line x1={handX0} y1={handY0} x2={handX} y2={handY} stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
          <circle cx={handX} cy={handY} r="13" fill="#fff" stroke="var(--ink)" strokeWidth="4" />
          <circle cx={C} cy={C} r={HUB_R} fill="#fff" />
          <text x={C} y={C - 14} className="dial-time">{fmtClock(handH)}</text>
          <text x={C} y={C + 22} className="dial-state" fill={v.col}>{v.label}</text>
        </svg>
        <ul className="dial-key">
          <li><i style={{ background: TEMP_COL }} />Core temp <b>{tempF(tL).toFixed(1)}°F, {tRising ? "rising" : "falling"}</b></li>
          <li><i style={{ background: MEL_COL }} />Melatonin <b>{mOn ? "on" : "off"}</b></li>
          <li><i style={{ background: CORT_COL }} />Cortisol <b>{cRising ? "rising" : "falling"}</b></li>
        </ul>
      </div>
      <div className="dial-side">
        <p className="dial-why" aria-live="polite">{whyFor(internalH)}</p>
        <h3>Move the clock with light</h3>
        <button type="button" className="switch" role="switch" aria-checked={morning} onClick={() => setMorning((on) => !on)}>
          <Sun size={24} aria-hidden="true" />
          <span>Morning sunlight<small>Pulls your clock earlier, so melatonin shows up sooner that night.</small></span>
          <i aria-hidden="true" />
        </button>
        <button type="button" className="switch" role="switch" aria-checked={screens} onClick={() => setScreens((on) => !on)}>
          <Smartphone size={24} aria-hidden="true" />
          <span>Hours of bright screen at night<small>Pushes it later. In one study, four hours of iPad reading each evening moved melatonin back about 1.5 hours.</small></span>
          <i aria-hidden="true" />
        </button>
        <p className="aside">The outer ring is alertness. This is a typical clock. Teen clocks usually run later than this one.</p>
      </div>
      <p className="sources">
        <Cite cite="Afternoon dip: Monk, Clin Sports Med 2005" url="https://pubmed.ncbi.nlm.nih.gov/15892914/" />
        <Cite cite="Morning and evening light: Khalsa et al., J Physiol 2003" />
        <Cite cite="Evening iPad: Chang et al., PNAS 2015" url="https://pubmed.ncbi.nlm.nih.gov/25535358/" />
        <Cite cite="Cortisol climbs after you wake: Pruessner et al., Life Sci 1997" url="https://pubmed.ncbi.nlm.nih.gov/9416776/" />
        <Cite cite="Teen clocks: Crowley et al. 2014" url="https://pubmed.ncbi.nlm.nih.gov/25380248/" />
      </p>
    </div>
  );
}
