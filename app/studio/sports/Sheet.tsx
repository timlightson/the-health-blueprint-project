"use client";

import { useEffect, useState } from "react";
import { LAB_THEMES } from "@/components/labs/labs-meta";
import { SPORT_TONE } from "@/components/labs/SportsGrid";
import { SPORTS } from "@/lib/sports-energy";

const SIZE = 700;

/** Render at double size and shrink, so spokes and nets stay clean. */
async function still(id: string) {
  const [{ renderStill }, { buildSport }, { COLORS }] = await Promise.all([
    import("@/components/three/still"),
    import("@/components/three/sports"),
    import("@/components/three/objects"),
  ]);
  const big = await createImageBitmap(await renderStill(buildSport(id), COLORS[SPORT_TONE[id]], SIZE * 2));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(big, 0, 0, SIZE, SIZE);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/webp", 0.92),
  );
}

/** Add ?only=soccer,tennis to look at a few, and ?cols=2 to look closer. */
export default function Sheet() {
  const [shots, setShots] = useState<Record<string, string>>({});
  const [view, setView] = useState<{ ids: string[]; cols: number } | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const only = params.get("only")?.split(",");
    const ids = SPORTS.map((sport) => sport.id).filter((id) => !only || only.includes(id));
    setView({ ids, cols: Number(params.get("cols") ?? 4) });
    let stopped = false;
    const urls: string[] = [];
    (async () => {
      for (const id of ids) {
        const blob = await still(id);
        if (stopped) return;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        setShots((all) => ({ ...all, [id]: url }));
      }
      setDone(true);
    })();
    return () => {
      stopped = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  if (!view) return null;
  return (
    <main data-note={done ? "done" : "rendering"} style={{ padding: 8, display: "grid", gridTemplateColumns: `repeat(${view.cols}, 1fr)`, gap: 8 }}>
      {view.ids.map((id) => (
        <a
          key={id}
          href={shots[id]}
          download={`${id}.webp`}
          style={{ position: "relative", aspectRatio: 1, borderRadius: 20, background: LAB_THEMES[SPORT_TONE[id]].tile }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shots[id] && <img src={shots[id]} alt="" width="100%" />}
          <small style={{ position: "absolute", left: 14, top: 10 }}>{id}: save still</small>
        </a>
      ))}
    </main>
  );
}
