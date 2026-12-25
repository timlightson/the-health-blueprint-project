"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ArrowRight } from "lucide-react";
import { MotionToggle } from "@/components/home/CoverMotion";
import Skyline from "@/components/home/Skyline";
import LabObject from "@/components/three/LabObject";
import { Spring } from "@/components/three/spring";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { debtByFriday, OPTIMAL_HOURS } from "@/lib/sleep-model";

// The moon is the control. Drag it across the sky to set a bedtime, from 9 PM
// to 2 AM in half hours, and the night around it answers.
const STEPS = 10;
const START = 5; // 11:30 PM
const FIRST_HOUR = 21;
const ALARM = 31; // 7 AM the next morning

/** The arc spans this much of the stage. Matches --arc-* in home.css. */
const EDGE = 0.17;
const SPAN = 1 - EDGE * 2;

const bedtimeAt = (step: number) => {
  const hour = FIRST_HOUR + step / 2;
  const whole = Math.floor(hour) % 24;
  const minutes = hour % 1 ? "30" : "00";
  return {
    clock: `${whole % 12 || 12}:${minutes}`,
    half: whole >= 12 ? "PM" : "AM",
    value: `${String(whole).padStart(2, "0")}:${minutes}`,
    hours: ALARM - hour,
  };
};

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const count = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function BedtimeSky() {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(START);
  const [touched, setTouched] = useState(false);
  const [holding, setHolding] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const moon = useRef<HTMLDivElement>(null);
  const dusk = useRef<HTMLDivElement>(null);
  const deep = useRef<HTMLDivElement>(null);
  const moonlight = useRef<SVGDefsElement>(null);
  /** Turns the moon's place on the arc into a place along the drawn street. */
  const street = useRef({ start: 0, span: 0 });
  const position = useRef(new Spring(START / STEPS, 0.42, 0.84));
  const frame = useRef(0);
  const drag = useRef<{ grab: number; trail: { u: number; t: number }[] } | null>(null);

  const night = bedtimeAt(step);
  const debt = debtByFriday(night.hours);

  const paint = useCallback(() => {
    const u = position.current.value;
    moon.current?.style.setProperty("--u", u.toFixed(4));
    if (dusk.current) dusk.current.style.opacity = String(1 - ease(0, 0.5, u));
    if (deep.current) deep.current.style.opacity = String(ease(0.42, 1, u));
    const under = (street.current.start + street.current.span * u).toFixed(1);
    moonlight.current
      ?.querySelectorAll("[data-moonlight]")
      .forEach((light) => light.setAttribute("gradientTransform", `translate(${under} 0)`));
  }, []);

  useEffect(() => {
    const drawing = moonlight.current?.ownerSVGElement;
    const sky = stage.current;
    if (!drawing || !sky) return;
    const measure = new ResizeObserver(() => {
      const ground = drawing.getBoundingClientRect();
      const arc = sky.getBoundingClientRect();
      const scale = Math.max(ground.width / 1440, ground.height / 240) || 1;
      const toStreet = (x: number) => (x - ground.left - ground.width / 2) / scale + 720;
      const start = toStreet(arc.left + arc.width * EDGE);
      street.current = { start, span: toStreet(arc.left + arc.width * (1 - EDGE)) - start };
      paint();
    });
    measure.observe(drawing);
    return () => measure.disconnect();
  }, [paint]);

  const run = useCallback(() => {
    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const tick = (now: number) => {
      position.current.step((now - last) / 1000);
      last = now;
      paint();
      if (!position.current.settled) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [paint]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const settle = (next: number) => {
    const to = Math.min(STEPS, Math.max(0, next));
    setStep(to);
    setTouched(true);
    position.current.target = to / STEPS;
    if (reduced) {
      position.current.snap();
      paint();
    } else run();
  };

  /** Where along the arc a pointer is. 0 is 9 PM, 1 is 2 AM. */
  const along = (clientX: number) => {
    const box = stage.current!.getBoundingClientRect();
    return ((clientX - box.left) / box.width - EDGE) / SPAN;
  };

  const follow = (u: number) => {
    // Past either end the moon resists instead of stopping dead.
    const held = u < 0 ? u * 0.18 : u > 1 ? 1 + (u - 1) * 0.18 : u;
    position.current.snap(held);
    paint();
    const next = Math.round(clamp(u) * STEPS);
    if (next !== step) {
      setStep(next);
      navigator.vibrate?.(6);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    cancelAnimationFrame(frame.current);
    const u = along(event.clientX);
    const onMoon = moon.current!.contains(event.target as Node);
    setTouched(true);
    setHolding(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      grab: onMoon ? u - position.current.value : 0,
      trail: [{ u, t: event.timeStamp }],
    };
    if (!onMoon) settle(Math.round(clamp(u) * STEPS));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const u = along(event.clientX) - drag.current.grab;
    const { trail } = drag.current;
    if (Math.abs(u - trail[0].u + drag.current.grab) < 0.004 && trail.length === 1) return;
    cancelAnimationFrame(frame.current);
    trail.push({ u, t: event.timeStamp });
    if (trail.length > 5) trail.shift();
    follow(u);
  };

  const onPointerUp = () => {
    const held = drag.current;
    drag.current = null;
    setHolding(false);
    if (!held || held.trail.length < 3) return;
    // Let go mid-swing and the moon keeps its speed, then lands on a half hour.
    const from = held.trail[0];
    const to = held.trail[held.trail.length - 1];
    const speed = ((to.u - from.u) / Math.max(1, to.t - from.t)) * 1000;
    const landing = Math.round(clamp(position.current.value + speed * 0.11) * STEPS);
    // A throw toward either end arrives gently instead of flying off the sky.
    const limit = landing === 0 || landing === STEPS ? 0.5 : 2;
    position.current.velocity = reduced ? 0 : Math.max(-limit, Math.min(limit, speed));
    settle(landing);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const move: Record<string, number> = {
      ArrowRight: step + 1,
      ArrowUp: step + 1,
      ArrowLeft: step - 1,
      ArrowDown: step - 1,
      Home: 0,
      End: STEPS,
    };
    if (!(event.key in move)) return;
    event.preventDefault();
    settle(move[event.key]);
  };

  return (
    <section className={`sky ${touched ? "is-touched" : ""} ${holding ? "is-holding" : ""}`}>
      <div className="sky-layer sky-night" />
      <div ref={dusk} className="sky-layer sky-dusk" style={{ opacity: 0 }} />
      <div ref={deep} className="sky-layer sky-deep" style={{ opacity: 0.05 }} />
      <div className="sky-stars" aria-hidden="true" />
      <div className="sky-stars sky-stars-late" aria-hidden="true" />

      <Skyline step={step} moonlight={moonlight} />
      <MotionToggle className="on-dark" />

      <div className="sky-copy">
        <h1>
          Your body.
          <br />
          Explained.
        </h1>
        <p>
          Change a habit. See what happens inside. Start with tonight: drag the
          moon to when you&apos;ll actually be asleep.
        </p>
        <a href="#blueprints">Or see all nine labs</a>
      </div>

      <div
        ref={stage}
        className="sky-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {Array.from({ length: 61 }, (_, i) => (
          <i key={i} className="sky-dot" style={{ "--u": i / 60 } as CSSProperties} />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={`sky-hour ${Math.abs(step - i * 2) < 2 ? "is-under" : ""}`}
            style={{ "--u": i / 5 } as CSSProperties}
            aria-hidden="true"
          >
            {bedtimeAt(i * 2).clock.replace(":00", "")}
            {i % 5 === 0 || i === 3 ? ` ${bedtimeAt(i * 2).half}` : ""}
          </span>
        ))}
        <div
          ref={moon}
          className="sky-moon"
          style={{ "--u": START / STEPS } as CSSProperties}
          role="slider"
          tabIndex={0}
          aria-label="Bedtime"
          aria-valuemin={0}
          aria-valuemax={STEPS}
          aria-valuenow={step}
          aria-valuetext={`${night.clock} ${night.half}, ${count(night.hours)} hours before a 7 AM alarm`}
          onKeyDown={onKeyDown}
          data-object-scope
        >
          <div className="sky-moon-rise">
            <div className="sky-glow" />
            <div className="sky-moon-body">
              <LabObject id="moon" value={(night.hours - 5) / 4} priority />
            </div>
            <div className="sky-time round" aria-hidden="true">
              <RollingNumber value={night.clock} /> {night.half}
            </div>
          </div>
        </div>
      </div>

      <div className="sky-dock">
        <p>
          <strong className="round">
            <RollingNumber value={count(night.hours)} /> hours
          </strong>
          <span>in bed before a 7 AM alarm</span>
        </p>
        <p>
          <strong className="round">
            <RollingNumber value={count(debt)} /> hours
          </strong>
          <span>short by Friday, counting from {OPTIMAL_HOURS} a night</span>
        </p>
        <Link href={`/labs/sleep?bedtime=${night.value}&wake=07:00`} className="button button-light">
          See your whole week <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
