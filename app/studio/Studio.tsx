"use client";

import { useEffect, useState } from "react";
import LabObject from "@/components/three/LabObject";
import { LABS, labVars } from "@/components/labs/labs-meta";
import type { ObjectId } from "@/components/three/objects";

export default function Studio() {
  const [value, setValue] = useState<number | undefined>(undefined);
  const [only, setOnly] = useState<string[] | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const given = params.get("v");
    if (given) setValue(Number(given));
    setOnly(params.get("only")?.split(",") ?? null);
    setReady(true);
  }, []);

  const save = async (id: ObjectId) => {
    const { renderLabStill } = await import("@/components/three/still");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await renderLabStill(id));
    link.download = `${id}.webp`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (!ready) return null;
  const labs = LABS.filter((lab) => !only || only.includes(lab.id));
  return (
    <main style={{ padding: 12 }}>
      <label style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 10 }}>
        Value {value ?? "at rest"}
        <input type="range" min={0} max={1} step={0.01} value={value ?? 0.5} onChange={(e) => setValue(Number(e.target.value))} />
        <button onClick={() => setValue(undefined)}>Rest</button>
        <button onClick={() => save("moon")}>Moon: save still</button>
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        {labs.map((lab) => (
          <div
            key={lab.id}
            data-object-scope
            style={{ ...labVars(lab.id), background: "var(--lab-tile)", borderRadius: 24, height: only ? 400 : 270, position: "relative", overflow: "hidden" }}
          >
            <LabObject id={lab.id} value={value} />
            <button onClick={() => save(lab.id)} style={{ position: "absolute", left: 14, top: 12, fontSize: 13 }}>
              {lab.name}: save still
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
