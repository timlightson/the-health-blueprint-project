"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const CoverMotionContext = createContext({
  paused: false,
  reduced: false,
  toggle: () => {},
});

/** Whether the 3D objects may drift on their own. One switch for the site. */
export function CoverMotionProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const toggle = useCallback(() => setPaused((value) => !value), []);
  const value = useMemo(() => ({ paused, reduced, toggle }), [paused, reduced, toggle]);
  return <CoverMotionContext.Provider value={value}>{children}</CoverMotionContext.Provider>;
}

export function useCoverMotion() {
  return useContext(CoverMotionContext);
}

/**
 * Stops the artwork from moving. Lives in the corner of whatever is moving
 * instead of floating over the page. Hidden when the device already asks for
 * less motion, since nothing drifts then.
 */
export function MotionToggle({ className = "" }: { className?: string }) {
  const { paused, reduced, toggle } = useCoverMotion();
  if (reduced) return null;
  const label = paused ? "Play moving artwork" : "Pause moving artwork";
  const Icon = paused ? Play : Pause;
  return (
    <button
      type="button"
      className={`motion-toggle ${className}`}
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      <Icon size={17} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}
