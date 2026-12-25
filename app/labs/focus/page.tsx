"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Camera, Gamepad2, Mail, MessageCircle, Play, RotateCcw, Smartphone, X } from "lucide-react";
import { Facts, LabBanner, LabBody, LabShell, Science, Stage } from "@/components/labs/kit";

const GREENS = 8;
const REDS = 2;
const TRIALS = GREENS + REDS;
const PINGS = [
  { icon: Smartphone, text: "New message" },
  { icon: Bell, text: "3 notifications" },
  { icon: MessageCircle, text: "They're typing" },
  { icon: Camera, text: "You got tagged" },
  { icon: Gamepad2, text: "Friend is online" },
  { icon: Mail, text: "New email" },
];

type Step = "intro" | "run" | "between" | "done";
interface Dot {
  id: number;
  x: number;
  y: number;
  decoy: boolean;
}
interface Ping {
  id: number;
  kind: number;
  x: number;
  y: number;
}

/** Every round gets the same dots in a new order, and never opens on a red one. */
const deal = () => {
  const deck = Array.from({ length: TRIALS }, (_, i) => i < REDS);
  for (let i = TRIALS - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  if (deck[0]) {
    const green = deck.indexOf(false);
    [deck[0], deck[green]] = [deck[green], deck[0]];
  }
  return deck;
};

const average = (list: number[]) =>
  list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;

export default function FocusLab() {
  const [step, setStep] = useState<Step>("intro");
  const [noisy, setNoisy] = useState(false);
  const [trial, setTrial] = useState(0);
  const [dot, setDot] = useState<Dot | null>(null);
  const [pings, setPings] = useState<Ping[]>([]);
  const [calm, setCalm] = useState<number[]>([]);
  const [loud, setLoud] = useState<number[]>([]);
  const [wrong, setWrong] = useState(0);

  const shownAt = useRef(0);
  const count = useRef(0);
  const deck = useRef<boolean[]>([]);
  const next = useRef(0);
  // Separate clocks. Answering a dot must not silence the notifications.
  const dotTimer = useRef(0);
  const pingTimer = useRef(0);

  const stopClocks = () => {
    clearTimeout(dotTimer.current);
    clearTimeout(pingTimer.current);
  };
  useEffect(() => stopClocks, []);

  const show = (withNoise: boolean) => {
    setDot({
      id: next.current++,
      x: 8 + Math.random() * 78,
      y: 16 + Math.random() * 58,
      decoy: deck.current[count.current],
    });
    shownAt.current = performance.now();
    dotTimer.current = window.setTimeout(() => advance(withNoise), 1500);
  };

  const advance = (withNoise: boolean) => {
    clearTimeout(dotTimer.current);
    setDot(null);
    count.current += 1;
    setTrial(count.current);
    if (count.current >= TRIALS) {
      stopClocks();
      setPings([]);
      setStep(withNoise ? "done" : "between");
      return;
    }
    dotTimer.current = window.setTimeout(() => show(withNoise), 350 + Math.random() * 550);
  };

  const ping = () => {
    setPings((list) => [
      ...list.slice(-3),
      { id: next.current++, kind: Math.floor(Math.random() * PINGS.length), x: 4 + Math.random() * 62, y: 8 + Math.random() * 74 },
    ]);
    pingTimer.current = window.setTimeout(ping, 650 + Math.random() * 500);
  };

  const begin = (withNoise: boolean) => {
    stopClocks();
    deck.current = deal();
    count.current = 0;
    setTrial(0);
    setNoisy(withNoise);
    setDot(null);
    setPings([]);
    setStep("run");
    setWrong(0);
    if (withNoise) {
      setLoud([]);
      pingTimer.current = window.setTimeout(ping, 500);
    } else setCalm([]);
    dotTimer.current = window.setTimeout(() => show(withNoise), 700);
  };

  const hit = (target: Dot) => {
    const time = performance.now() - shownAt.current;
    if (target.decoy) setWrong((n) => n + 1);
    else (noisy ? setLoud : setCalm)((list) => [...list, time]);
    advance(noisy);
  };

  const a = average(calm);
  const b = average(loud);
  const cost = a && b ? b - a : 0;
  const longest = Math.max(a, b, 1);

  return (
    <LabShell lab="focus" badge={a ? { text: `${a} ms calm` } : undefined}>
      <LabBanner
        lab="focus"
        title="Feel the switch cost"
        subtitle="Same easy game, twice. Tap the green dot the moment it shows up. First in a quiet room, then with your phone going off."
      />
      <LabBody>
        <Stage className="focus-stage">
          <div className="hud">
            <span>{noisy ? "Round 2, with noise" : "Round 1, quiet"}</span>
            <span className="pips" role="img" aria-label={`${trial} of ${TRIALS} dots done`}>
              {Array.from({ length: TRIALS }, (_, i) => (
                <i key={i} className={i < trial ? "is-on" : ""} />
              ))}
            </span>
          </div>

          {step === "intro" && (
            <div className="stage-center">
              <h2>First, a quiet room.</h2>
              <p>Ten dots, one at a time. Eight are green. Tap those as fast as you can, and leave the two red ones with an X alone.</p>
              <button type="button" className="button button-glow" onClick={() => begin(false)}>
                <Play size={17} fill="currentColor" aria-hidden="true" /> Start round 1
              </button>
            </div>
          )}

          {step === "run" && (
            <div className="focus-field">
              {pings.map((p) => {
                const { icon: Icon, text } = PINGS[p.kind];
                return (
                  <div key={p.id} className="focus-ping" style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-hidden="true">
                    <Icon size={18} /> {text}
                  </div>
                );
              })}
              {dot && (
                <button
                  key={dot.id}
                  type="button"
                  className={`focus-dot ${dot.decoy ? "is-decoy" : ""}`}
                  style={{ left: `${dot.x}%`, top: `${dot.y}%` }}
                  onPointerDown={() => hit(dot)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && hit(dot)}
                  aria-label={dot.decoy ? "Red, leave it" : "Tap now"}
                >
                  {dot.decoy && <X size={28} strokeWidth={3} aria-hidden="true" />}
                </button>
              )}
            </div>
          )}

          {step === "between" && (
            <div className="stage-center">
              <strong className="figure round">{a} ms</strong>
              <p>That&apos;s you with nothing in the way. Now the same game, except your phone won&apos;t leave you alone.</p>
              <button type="button" className="button button-glow" onClick={() => begin(true)}>
                <Play size={17} fill="currentColor" aria-hidden="true" /> Bring the noise
              </button>
            </div>
          )}

          {step === "done" && (
            <div className="stage-center">
              <h2>{cost > 15 ? `The noise cost you ${cost} ms a tap.` : cost < -15 ? "You got faster." : "You barely flinched."}</h2>
              <div className="duel">
                <p><span>Quiet</span><i style={{ transform: `scaleX(${a / longest})` }} /><b>{a} ms</b></p>
                <p><span>Noisy</span><i style={{ transform: `scaleX(${b / longest})` }} /><b>{b} ms</b></p>
              </div>
              <p>
                {wrong > 0 && `You also hit ${wrong} red ${wrong === 1 ? "one" : "ones"}. `}
                {cost > 15
                  ? "You got the same mix of dots both times. The only thing that changed was the notifications. Eight taps is a small sample, though, so run it again."
                  : "Practice helps, and eight taps is a small sample. Run it again and see if it holds."}
              </p>
              <button type="button" className="button button-glow" onClick={() => begin(false)}>
                <RotateCcw size={17} aria-hidden="true" /> Play again
              </button>
            </div>
          )}
        </Stage>

        <Facts
          items={[
            { value: "25 min", label: "on average before office workers got back to a task they were pulled away from" },
            { value: "Every switch", label: "costs a little time, and harder tasks cost more" },
            { value: "1 at a time", label: "is how almost everyone's brain does thinking tasks" },
          ]}
        />
        <Science
          intro="For almost everyone, doing two thinking tasks at once really means switching between them, fast. A switch can leave some of your attention on the thing you just left. Researchers call that attention residue."
          points={[
            { text: "When office workers got interrupted and came back the same day, it took about 25 minutes on average, usually after two other tasks.", cite: "Mark, Gonzalez & Harris, CHI 2005", url: "https://www.ics.uci.edu/~gmark/CHI2005.pdf" },
            { text: "Switching between tasks takes longer than doing them one after the other, and the cost grows with harder rules.", cite: "Rubinstein, Meyer & Evans, J Exp Psychol 2001", url: "https://pubmed.ncbi.nlm.nih.gov/11518143/" },
            { text: "Attention left over from the last task lowers how well you do on the next one.", cite: "Leroy, Org Behav Hum Decis Process 2009", url: "https://doi.org/10.1016/j.obhdp.2009.04.002" },
            { text: "In a study of 200 people, about 2.5% could do two tasks at once with no drop. Everyone else got worse.", cite: "Watson & Strayer, Psychon Bull Rev 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20702865/" },
          ]}
        />
      </LabBody>
    </LabShell>
  );
}
