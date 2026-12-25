"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useCoverMotion } from "@/components/home/CoverMotion";
import type { View } from "./engine";
import type { ObjectId } from "./objects";

export interface LabObjectProps {
  id: ObjectId;
  /** 0 to 1. Leave it out on covers; pass a lab's live number to drive it. */
  value?: number;
  /** Size relative to the shorter side of the container. */
  zoom?: number;
  /** Nudge the object, as a fraction of the container. */
  offset?: [number, number];
  /** Load the still image right away. Only for the first screen. */
  priority?: boolean;
  className?: string;
}

/**
 * A lab's 3D object. It leans toward the pointer, squashes when pressed, and
 * shows `value` physically. Pointer events come from the nearest parent marked
 * `data-object-scope`, so a whole card can wake its object.
 *
 * A still image holds the same pose until the live render is ready, and stays
 * if WebGL is unavailable. Decorative by design: the number it shows must
 * always be on the page as text too.
 */
export default function LabObject({
  id,
  value,
  zoom = 1,
  offset,
  priority = false,
  className = "",
}: LabObjectProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const latest = useRef({ value, still: false });
  const [near, setNear] = useState(false);
  const [live, setLive] = useState(false);
  const { paused, reduced } = useCoverMotion();
  const still = paused || reduced;
  const [ox, oy] = offset ?? [0, 0];

  useEffect(() => {
    latest.current = { value, still };
    view.current?.setValue(value);
  }, [value, still]);

  useEffect(() => {
    view.current?.setStill(still);
  }, [still]);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { rootMargin: "160px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Open a view while on screen. The 3D engine itself loads on first use.
  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    import("./engine")
      .then(({ openView }) => {
        if (cancelled || !canvas.current) return;
        view.current = openView({
          canvas: canvas.current,
          id,
          zoom,
          offset: [ox, oy],
          value: latest.current.value,
          still: latest.current.still,
          onReady: () => setLive(true),
          onLost: () => setLive(false),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      view.current?.dispose();
      view.current = null;
      setLive(false);
    };
  }, [near, id, zoom, ox, oy]);

  useEffect(() => {
    const node = root.current;
    if (!node || !near) return;
    const scope = node.closest<HTMLElement>("[data-object-scope]") ?? node;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const box = node.getBoundingClientRect();
      view.current?.setPointer(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        ((event.clientY - box.top) / box.height) * 2 - 1,
      );
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "touch") view.current?.setHover(true);
    };
    const leave = () => {
      view.current?.setHover(false);
      view.current?.setPressed(false);
    };
    const down = () => view.current?.setPressed(true);
    const up = () => view.current?.setPressed(false);
    const focus = () => {
      if (scope.matches(":focus-visible")) view.current?.setHover(true);
    };
    scope.addEventListener("pointerenter", enter);
    scope.addEventListener("pointermove", move);
    scope.addEventListener("pointerleave", leave);
    scope.addEventListener("pointercancel", leave);
    scope.addEventListener("pointerdown", down);
    scope.addEventListener("pointerup", up);
    scope.addEventListener("focus", focus);
    scope.addEventListener("blur", leave);

    // Phones have no hover, so the card in the middle of the screen performs.
    let centered: IntersectionObserver | undefined;
    if (window.matchMedia("(hover: none)").matches) {
      centered = new IntersectionObserver(
        ([entry]) => view.current?.setHover(entry.isIntersecting),
        { rootMargin: "-42% 0px -42% 0px" },
      );
      centered.observe(node);
    }
    return () => {
      centered?.disconnect();
      scope.removeEventListener("pointerenter", enter);
      scope.removeEventListener("pointermove", move);
      scope.removeEventListener("pointerleave", leave);
      scope.removeEventListener("pointercancel", leave);
      scope.removeEventListener("pointerdown", down);
      scope.removeEventListener("pointerup", up);
      scope.removeEventListener("focus", focus);
      scope.removeEventListener("blur", leave);
    };
  }, [near]);

  return (
    <div
      ref={root}
      className={`lab-object ${live ? "is-live" : ""} ${className}`}
      style={{ "--zoom": zoom, "--ox": ox, "--oy": oy } as CSSProperties}
      aria-hidden="true"
    >
      <Image
        src={`/images/labs/objects/${id}.webp`}
        alt=""
        width={1080}
        height={1080}
        priority={priority}
        className="lab-object-still"
      />
      <canvas ref={canvas} className="lab-object-canvas" />
    </div>
  );
}
