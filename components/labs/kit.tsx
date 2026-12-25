"use client";

import { useId, useState, ViewTransition, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { MotionToggle } from "@/components/home/CoverMotion";
import { LabHeader, HeaderBadge, LabFooter } from "@/components/labs/LabChrome";
import LabObject from "@/components/three/LabObject";
import { labVars, type LabId } from "@/components/labs/labs-meta";

// ─── The lab kit ─────────────────────────────────────────────────────────────
// Every lab is built from these pieces, so lab #10 is one short file: a Shell, a
// Banner whose object shows the lab's live number, Stages for games, Panels for
// everything else, then Facts and Science.

/** Page frame. Sets the lab's colors for everything inside it. */
export function LabShell({
  lab,
  badge,
  children,
}: {
  lab: LabId;
  badge?: { color?: string; text: string };
  children: ReactNode;
}) {
  return (
    <div className="lab" style={labVars(lab)}>
      <LabHeader
        lab={lab}
        badge={badge ? <HeaderBadge color={badge.color}>{badge.text}</HeaderBadge> : undefined}
      />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <LabFooter />
    </div>
  );
}

/**
 * The top of a lab, and the same tile the reader tapped on the homepage. Pass
 * `value` (0 to 1) and the object acts it out; `reading` says it in words.
 */
export function LabBanner({
  lab,
  title,
  subtitle,
  value,
  reading,
  tall = false,
  children,
}: {
  lab: LabId;
  title: ReactNode;
  subtitle: ReactNode;
  value?: number;
  reading?: ReactNode;
  /** Room for controls under the words. */
  tall?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={`banner ${tall ? "is-tall" : ""}`} data-object-scope>
      <ViewTransition name={`tile-${lab}`} share="morph" default="none">
        <div className="banner-tile" />
      </ViewTransition>
      <div className="banner-words">
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
      </div>
      <div className="banner-side">
        <ViewTransition name={`object-${lab}`} share="morph" default="none">
          <div className="banner-object">
            <LabObject id={lab} value={value} priority />
          </div>
        </ViewTransition>
        {reading && <p className="reading">{reading}</p>}
      </div>
      <MotionToggle className="on-tile" />
    </section>
  );
}

/** Column everything below the banner sits in. */
export function LabBody({ children }: { children: ReactNode }) {
  return <div className="lab-body">{children}</div>;
}

/** Dark, focused surface for games and simulations. */
export function Stage({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <section className={`stage ${className}`} style={style}>
      {children}
    </section>
  );
}

/** White surface with a heading that says what you are looking at. */
export function Panel({
  title,
  note,
  aside,
  children,
  className = "",
}: {
  title?: ReactNode;
  note?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || aside) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {note && <p>{note}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** One choice out of a few. The marker slides to whichever is picked. */
export function Segments<Value extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: Value; label: ReactNode }[];
  value: Value;
  onChange: (value: Value) => void;
  label: string;
}) {
  const index = options.findIndex((option) => option.value === value);
  return (
    <div
      className="segments"
      role="group"
      aria-label={label}
      style={{ "--count": options.length, "--index": index } as CSSProperties}
    >
      <i aria-hidden="true" />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Three things worth remembering. */
export function Facts({ items }: { items: { value: string; label: string }[] }) {
  return (
    <dl className="facts">
      {items.map((item) => (
        <div key={item.value + item.label}>
          <dt className="round">{item.value}</dt>
          <dd>{item.label}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A section that opens and closes to its real height, and can turn around midway. */
export function Disclosure({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className={`disclosure ${open ? "is-open" : ""}`}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{title}</span>
          {note && <small>{note}</small>}
          <ChevronDown size={24} aria-hidden="true" />
        </button>
      </h2>
      <div id={id} className="disclosure-body" inert={!open}>
        <div>
          <div className="disclosure-pad">{children}</div>
        </div>
      </div>
    </section>
  );
}

export interface SciencePoint {
  text: string;
  cite: string;
  /** Link to the paper itself, when it has a stable public page. */
  url?: string;
}

export function Cite({ cite, url }: { cite: string; url?: string }) {
  if (!url) return <cite>{cite}</cite>;
  return (
    <cite>
      <a href={url} target="_blank" rel="noopener noreferrer">
        {cite}
        <ArrowUpRight size={14} aria-hidden="true" />
      </a>
    </cite>
  );
}

/** Where the numbers come from. */
export function Science({
  intro,
  points,
  note,
}: {
  intro: string;
  points: SciencePoint[];
  note?: string;
}) {
  return (
    <Disclosure
      title="How do we know?"
      note={`${points.length} ${points.length === 1 ? "finding" : "findings"}, with sources`}
    >
      <p className="science-intro">{intro}</p>
      <ul className="science-points">
        {points.map((point) => (
          <li key={point.text}>
            <p>{point.text}</p>
            <Cite cite={point.cite} url={point.url} />
          </li>
        ))}
      </ul>
      {note && <p className="science-note">{note}</p>}
    </Disclosure>
  );
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
