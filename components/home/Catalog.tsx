"use client";

import { addTransitionType, startTransition, useState, ViewTransition } from "react";
import { MotionToggle } from "./CoverMotion";
import LabCard from "./LabCard";
import { LABS, LAB_TAGS, type LabId } from "@/components/labs/labs-meta";

const QUESTIONS: Record<LabId, string> = {
  sleep: "What does your week of sleep add up to?",
  energy: "Why do you hit a wall in the afternoon?",
  stress: "When does pressure become too much?",
  hydration: "What changes when you lose water?",
  sound: "How much sound is too much?",
  focus: "Where does your attention go?",
  breath: "What changes when you slow your breathing?",
  caffeine: "What’s still in your system at bedtime?",
  vision: "How do screens change the way you see?",
};

// Reading order for the full wall. Sleep already has the whole sky above, so it
// sits lower down instead of opening the grid with a second moon.
const ORDER: LabId[] = [
  "energy",
  "stress",
  "hydration",
  "sound",
  "focus",
  "breath",
  "caffeine",
  "sleep",
  "vision",
];
const WIDE: LabId[] = ["energy", "breath", "sleep"];
const TOPICS = ["All", "Recovery", "Fuel", "Mind", "Senses", "Reset"];

export default function Catalog() {
  const [topic, setTopic] = useState("All");
  const all = topic === "All";
  const labs = ORDER.map((id) => LABS.find((lab) => lab.id === id)!).filter(
    (lab) => all || LAB_TAGS[lab.id] === topic,
  );

  const choose = (next: string) =>
    startTransition(() => {
      addTransitionType("filter");
      setTopic(next);
    });

  return (
    <section className="catalog page-width" id="blueprints">
      <div className="catalog-head">
        <h2>Follow your curiosity.</h2>
        <p>Nine labs, nine questions you&apos;ve probably had. Pick one and mess with it.</p>
      </div>
      <div className="topics" role="group" aria-label="Filter labs by topic">
        {TOPICS.map((value) => (
          <button key={value} aria-pressed={topic === value} onClick={() => choose(value)}>
            {value}
          </button>
        ))}
        <MotionToggle />
      </div>
      <p className="sr-only" aria-live="polite">
        {labs.length} {labs.length === 1 ? "lab" : "labs"} shown
      </p>
      <div className={`lab-wall ${all ? "" : "is-filtered"}`}>
        {labs.map((lab) => (
          <ViewTransition
            key={lab.id}
            enter={{ filter: "card-in", default: "none" }}
            exit={{ filter: "card-out", default: "none" }}
            update={{ filter: "card-move", default: "none" }}
            default="none"
          >
            <div className={`lab-cell cell-${lab.id}`}>
              <LabCard
                lab={lab}
                question={QUESTIONS[lab.id]}
                layout={all && WIDE.includes(lab.id) ? "wide" : "tall"}
              />
            </div>
          </ViewTransition>
        ))}
      </div>
    </section>
  );
}
