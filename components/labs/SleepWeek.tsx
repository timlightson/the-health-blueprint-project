"use client";

import { Panel } from "@/components/labs/kit";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useTrack } from "@/hooks/use-track";
import { OPTIMAL_HOURS } from "@/lib/sleep-model";

const MIN = 3;
const MAX = 11;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const show = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Night({
  day,
  hours,
  debt,
  onChange,
}: {
  day: number;
  hours: number;
  debt: number;
  onChange: (hours: number) => void;
}) {
  const shown = Math.min(MAX, Math.max(MIN, hours));
  const { track, along, handle } = useTrack({ value: shown, min: MIN, max: MAX, step: 0.5, onChange, vertical: true, text: `${show(hours)} hours asleep, ${show(debt)} hours short so far` });
  return (
    <div className="night">
      <strong className="round"><RollingNumber value={show(hours)} /> h</strong>
      <div
        ref={track}
        className={`night-track ${hours >= 8 ? "is-good" : hours >= 6.5 ? "is-ok" : "is-low"}`}
        {...handle}
        aria-label={`${FULL[day]} night`}
      >
        <i style={{ transform: `translateY(${(1 - along) * 100}%)` }} />
        <b style={{ bottom: `${along * 100}%` }} />
      </div>
      <span>{DAYS[day]}</span>
      <small>{debt ? `${show(debt)} h short` : "All caught up"}</small>
    </div>
  );
}

/** The school week as five columns you can grab. Debt adds up underneath. */
export default function SleepWeek({
  nights,
  debts,
  custom,
  onNight,
  onEven,
}: {
  nights: number[];
  debts: number[];
  /** Nights have been set one by one instead of from the schedule. */
  custom: boolean;
  onNight: (day: number, hours: number) => void;
  onEven: () => void;
}) {
  return (
    <Panel
      title="Watch the week add up"
      note="Drag any night up or down. What you miss carries over to the next day."
      aside={
        <button type="button" className="button button-quiet week-even" onClick={onEven} disabled={!custom}>
          Make every night the same
        </button>
      }
    >
      <div className="week">
        <i className="week-line" style={{ "--at": (OPTIMAL_HOURS - MIN) / (MAX - MIN) } as React.CSSProperties} aria-hidden="true">
          <span>{OPTIMAL_HOURS} h</span>
        </i>
        {nights.map((hours, day) => (
          <Night key={day} day={day} hours={hours} debt={debts[day]} onChange={(next) => onNight(day, next)} />
        ))}
      </div>
    </Panel>
  );
}
