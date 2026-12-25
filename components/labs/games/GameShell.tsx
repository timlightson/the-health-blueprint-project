"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Segments } from "@/components/labs/kit";
import { SubHeader } from "@/components/labs/LabChrome";
import { labVars } from "@/components/labs/labs-meta";
import { type Difficulty, DIFFICULTIES, diffMeta } from "./core";

export interface GameResult {
  headline: string;
  sub?: string;
  tone?: "good" | "mid" | "bad";
}

export interface GameApi {
  difficulty: Difficulty;
  hours: number;
  finish: (r: GameResult) => void;
}

/** Frame for the seven quick games: pick a sleep level, play, see how it went. */
export default function GameShell({
  title,
  description,
  researchNote,
  children,
}: {
  title: string;
  description: string;
  researchNote: string;
  children: (api: GameApi) => React.ReactNode;
}) {
  const [difficulty, setDifficulty] = useState<Difficulty>("6hr");
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const level = diffMeta(difficulty);

  const restart = (next = difficulty) => {
    setDifficulty(next);
    setResult(null);
    setRun((n) => n + 1);
  };

  return (
    <div className="lab" style={labVars("sleep")}>
      <SubHeader href="/labs/sleep#games" back="Sleep games" name={title} />
      <main id="main-content" tabIndex={-1} className="game-page">
        <header>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        <div className="game-level">
          <Segments
            label="How much sleep did you get?"
            value={difficulty}
            onChange={restart}
            options={DIFFICULTIES.map((d) => ({ value: d.id, label: d.label.replace(" of sleep", "") }))}
          />
          <p aria-live="polite">{level.explainer}</p>
        </div>
        {result ? (
          <section className="game-board game-result" aria-live="polite">
            <strong className={`round is-${result.tone ?? "mid"}`}>{result.headline}</strong>
            {result.sub && <p>{result.sub}</p>}
            <p className="game-note">{researchNote}</p>
            <button type="button" className="button button-ink" onClick={() => restart()}>
              <RotateCcw size={17} aria-hidden="true" /> Play again
            </button>
            {difficulty !== "4hr" && (
              <button type="button" className="button button-tint" onClick={() => restart("4hr")}>Try it on 4 hours</button>
            )}
          </section>
        ) : (
          <div key={`${difficulty}-${run}`}>
            {children({ difficulty, hours: level.hours, finish: setResult })}
          </div>
        )}
      </main>
    </div>
  );
}
