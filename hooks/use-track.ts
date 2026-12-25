"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

/**
 * Drag a handle along a track, or move it with the arrow keys. Tracks the
 * finger 1:1 and keeps hold of the spot you grabbed. Put `track` on the track
 * and spread `handle` on whatever you grab.
 */
export function useTrack({
  value,
  min,
  max,
  step,
  onChange,
  text,
  vertical = false,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** The value in words, for screen readers. */
  text: string;
  vertical?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);

  const at = (event: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    const along = vertical
      ? (box.bottom - event.clientY) / box.height
      : (event.clientX - box.left) / box.width;
    return min + along * (max - min);
  };
  const set = (next: number) => {
    const snapped = Math.round(Math.min(max, Math.max(min, next)) / step) * step;
    const clean = Number(snapped.toFixed(4));
    if (clean !== value) onChange(clean);
  };
  const release = () => {
    grab.current = null;
  };

  return {
    track,
    /** 0 to 1, for placing the handle. */
    along: (value - min) / (max - min),
    handle: {
      role: "slider" as const,
      tabIndex: 0,
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-valuenow": value,
      "aria-valuetext": text,
      "aria-orientation": vertical ? ("vertical" as const) : ("horizontal" as const),
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        grab.current = at(event) - value;
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (grab.current !== null) set(at(event) - grab.current);
      },
      onPointerUp: release,
      onPointerCancel: release,
      onKeyDown: (event: KeyboardEvent) => {
        const by = event.shiftKey ? step * 4 : step;
        const to: Record<string, number> = {
          ArrowLeft: value - by,
          ArrowDown: value - by,
          ArrowRight: value + by,
          ArrowUp: value + by,
          Home: min,
          End: max,
        };
        if (!(event.key in to)) return;
        event.preventDefault();
        set(to[event.key]);
      },
    },
  };
}
