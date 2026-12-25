"use client";

import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import GamesSection from "@/components/labs/games/GamesSection";
import { Cite, clamp, LabBanner, LabBody, LabShell, Panel, Science } from "@/components/labs/kit";
import PhoneBeforeBed from "@/components/labs/PhoneBeforeBed";
import SleepWeek, { show } from "@/components/labs/SleepWeek";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useTrack } from "@/hooks/use-track";
import { hoursInBed, OPTIMAL_HOURS } from "@/lib/sleep-model";
import { playSound } from "@/lib/sleep-sound";

const SCENARIOS = [
  {
    title: "Your friend cancels plans",
    wellRested: "You're a little annoyed but you move on with your day.",
    deprived: "You start wondering if they actually wanted to hang out in the first place.",
  },
  {
    title: "You forgot your homework",
    wellRested: "It's frustrating but you deal with it and move on.",
    deprived: "You feel like giving up on the whole class.",
  },
  {
    title: "Someone gives you feedback",
    wellRested: "You listen, take what makes sense, and keep going.",
    deprived: "It feels like a personal attack even when it's not.",
  },
  {
    title: "Something small goes wrong",
    wellRested: "You're bothered for a second and then it's over.",
    deprived: "It hits way harder than it should. You might snap or get emotional out of nowhere.",
  },
  {
    title: "You get a bad grade on a test",
    wellRested: "You're disappointed but you think about what to change next time.",
    deprived: "You get frustrated and start telling yourself there's no point in trying.",
  },
  {
    title: "Your parents ask you to do something",
    wellRested: "You might not want to but you just do it.",
    deprived: "You blow up over something that wasn't even a big deal.",
  },
  {
    title: "You see friends hanging out without you",
    wellRested: "You figure they just didn't think to text you. Not a big deal.",
    deprived: "You start convincing yourself they don't want you around.",
  },
  {
    title: "Someone bumps into you in the hallway",
    wellRested: "You don't really think about it.",
    deprived: "You get way more irritated than the situation calls for.",
  },
  {
    title: "You have to present in front of class",
    wellRested: "You're a little nervous but you get through it.",
    deprived: "Your thoughts won't come together. You lose your train of thought and freeze up.",
  },
  {
    title: "A teacher calls on you and you don't know the answer",
    wellRested: "It's awkward for a second and then you forget about it.",
    deprived: "You keep thinking about it for the rest of the day.",
  },
];

// CDC, 2023 National YRBS Data Users Guide, sleep on an average school night.
const TEENS = [
  { label: "Under 6 hours", share: 23.2, from: 3, to: 6, tone: "low" },
  { label: "6 to 7 hours", share: 53.6, from: 6, to: 8, tone: "ok" },
  { label: "8 to 9 hours", share: 21.7, from: 8, to: 10, tone: "good" },
  { label: "10 or more", share: 1.5, from: 10, to: 12, tone: "more" },
];

// ─── What short nights do ────────────────────────────────────────────────────
// The order comes from research: attention takes the biggest hit (Lim & Dinges
// 2010; Lo 2016), mood next, memory a small one (Crowley 2024). The bars are a
// sketch of that order. They are not measurements, so they get words, not units.
const EFFECTS = [
  { name: "Attention", slope: 0.17, words: ["Sharp", "Slipping", "Patchy", "Zoning out"] },
  { name: "Mood", slope: 0.13, words: ["Even", "Touchier", "On edge", "Raw"] },
  { name: "Memory", slope: 0.07, words: ["Sticking", "Mostly sticking", "Leaky", "Leaky"] },
];

function Friday({ hours }: { hours: number }) {
  const short = Math.max(0, OPTIMAL_HOURS - hours);
  return (
    <Panel
      title="Where that leaves you by Friday"
      note="Short nights don't hit everything equally. Attention goes first."
    >
      <div className="effects">
        {EFFECTS.map(({ name, slope, words }) => {
          const level = clamp(1 - short * slope, 0.08, 1);
          return (
            <div key={name}>
              <span>{name}</span>
              <strong className="round">{words[level > 0.88 ? 0 : level > 0.68 ? 1 : level > 0.4 ? 2 : 3]}</strong>
              <div aria-hidden="true"><i style={{ transform: `scaleX(${level})` }} /></div>
            </div>
          );
        })}
      </div>
      {hours <= 6 && (
        <p className="effects-note">
          In one lab study, adults held to 6 hours or less a night for two weeks slipped as far as people who had
          skipped one or two whole nights. Most of them didn&apos;t notice.{" "}
          <Cite cite="Van Dongen et al., SLEEP 2003" url="https://pubmed.ncbi.nlm.nih.gov/12683469/" />
        </p>
      )}
      <p className="aside">A sketch of the pattern studies find, not a measurement of you.</p>
    </Panel>
  );
}

function Compare({ hours }: { hours: number }) {
  // Find your place inside your own segment. The segments are not evenly spaced.
  let left = 0;
  let at = 0;
  let mine = TEENS[0];
  for (const group of TEENS) {
    if (hours >= group.from) {
      mine = group;
      at = left + clamp((hours - group.from) / (group.to - group.from), 0.02, 0.98) * group.share;
    }
    left += group.share;
  }
  const line =
    hours >= 8
      ? "You're with the roughly 1 in 4 US high schoolers who get 8 hours or more."
      : hours >= 6
        ? "You're in the biggest group. It feels normal because everyone around you is doing it."
        : "That's nearly 1 in 4 US high schoolers. It's common, and it's well short of the 8 to 10 hours teens need.";
  return (
    <Panel title="Three out of four teens don't get 8 hours" note={line}>
      <div className="crowd">
        <div className="crowd-you" style={{ transform: `translateX(${at}cqw)` }}><span>You, {show(hours)} h</span></div>
        <div className="crowd-bar" aria-hidden="true">
          {TEENS.map((group) => (
            <i key={group.label} className={`is-${group.tone} ${group === mine ? "is-mine" : ""}`} style={{ flexGrow: group.share }} />
          ))}
        </div>
        <ul>
          {TEENS.map((group) => (
            <li key={group.label}><i className={`is-${group.tone}`} />{group.label} <b>{group.share < 2 ? group.share : Math.round(group.share)}%</b></li>
          ))}
        </ul>
      </div>
      <p className="sources"><Cite cite="CDC Youth Risk Behavior Survey, 2023" url="https://www.cdc.gov/yrbs/media/pdf/2023/2023_National_YRBS_Data_Users_Guide508.pdf" /></p>
    </Panel>
  );
}

// ─── The weekend ─────────────────────────────────────────────────────────────

function WeekendNight({ label, hours, onChange }: { label: string; hours: number; onChange: (n: number) => void }) {
  const { track, along, handle } = useTrack({ value: hours, min: 6, max: 13, step: 0.5, onChange, text: `${show(hours)} hours` });
  return (
    <div className="weekend-night">
      <p>{label} <strong className="round"><RollingNumber value={show(hours)} /> h</strong></p>
      <div ref={track} className="rail">
        <i style={{ transform: `scaleX(${along})` }} />
        <button type="button" className="rail-grip is-plain" aria-label={`${label} sleep`} style={{ left: `${along * 100}%` }} {...handle} />
      </div>
    </div>
  );
}

function Weekend({ friday }: { friday: number }) {
  const [sat, setSat] = useState(10);
  const [sun, setSun] = useState(9);
  const afterSat = Math.max(0, friday + OPTIMAL_HOURS - sat);
  const monday = Math.max(0, afterSat + OPTIMAL_HOURS - sun);
  const top = Math.max(5, friday, afterSat, monday);
  const line =
    friday === 0 && monday === 0
      ? "Nothing to catch up on. You start Monday even."
      : monday > friday
        ? "The weekend made it worse. You start Monday further behind than you ended Friday."
        : monday === 0
          ? "On paper you got the hours back. In a study that copied a school week, teens' attention still hadn't bounced all the way back after two long nights."
          : `You got some of it back and still start Monday ${show(monday)} hours short.`;
  return (
    <Panel title="Can the weekend fix it?" note="Set both nights and see what's left by Monday morning.">
      <div className="weekend">
        <div className="weekend-nights">
          <WeekendNight label="Saturday night" hours={sat} onChange={setSat} />
          <WeekendNight label="Sunday night" hours={sun} onChange={setSun} />
        </div>
        <div className="weekend-steps">
          {[["Friday", friday], ["Sunday", afterSat], ["Monday", monday]].map(([day, debt]) => (
            <div key={day}>
              <strong className="round"><RollingNumber value={show(Number(debt))} /> h</strong>
              <div aria-hidden="true"><i style={{ transform: `scaleY(${Number(debt) / top})` }} /></div>
              <span>{day}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="weekend-line">{line}</p>
      <p className="sources"><Cite cite="Lo et al., SLEEP 2017" url="https://pubmed.ncbi.nlm.nih.gov/28364507/" /></p>
    </Panel>
  );
}

// ─── Same moment, two brains ─────────────────────────────────────────────────

function Moments({ hours }: { hours: number }) {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const move = (by: number) => {
    setIndex((i) => (i + by + SCENARIOS.length) % SCENARIOS.length);
    playSound("click");
  };
  const scene = SCENARIOS[index];
  const tired =
    hours >= 8
      ? "Honestly, pretty similar. You handle it and move on."
      : hours >= 7
        ? "You're more on edge than usual. You hold it together, but it takes effort."
        : scene.deprived;
  return (
    <Panel
      title="Same moment, different brain"
      note="Your amygdala is the part of your brain that reacts to threats. Short on sleep, it reacts more strongly, so small things feel bigger."
    >
      <div
        className="moments"
        onTouchStart={(event: TouchEvent) => (start.current = event.touches[0].clientX)}
        onTouchEnd={(event: TouchEvent) => {
          const moved = event.changedTouches[0].clientX - (start.current ?? 0);
          if (Math.abs(moved) > 44) move(moved < 0 ? 1 : -1);
        }}
      >
        <div className="moments-head">
          <h3 aria-live="polite">{scene.title}</h3>
          <div>
            <button type="button" className="round-button" onClick={() => move(-1)} aria-label="Previous moment"><ArrowLeft size={20} /></button>
            <span className="tabular-nums">{index + 1} of {SCENARIOS.length}</span>
            <button type="button" className="round-button" onClick={() => move(1)} aria-label="Next moment"><ArrowRight size={20} /></button>
          </div>
        </div>
        <div className="moments-pair" key={index}>
          <p><b>You, rested</b>{scene.wellRested}</p>
          <p className={hours < 8 ? "is-tired" : ""}><b>You, on {show(hours)} hours</b>{tired}</p>
        </div>
      </div>
      <p className="sources"><Cite cite="Yoo et al., Current Biology 2007" url="https://pubmed.ncbi.nlm.nih.gov/17956744/" /></p>
    </Panel>
  );
}

// ─── The lab ─────────────────────────────────────────────────────────────────

const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export default function SleepLab() {
  const [bedtime, setBedtime] = useState("22:00");
  const [wake, setWake] = useState("07:00");
  const [custom, setCustom] = useState<number[] | null>(null);

  // Pick up the bedtime set on the homepage.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bed = params.get("bedtime");
    const rise = params.get("wake");
    if (bed && CLOCK.test(bed)) setBedtime(bed);
    if (rise && CLOCK.test(rise)) setWake(rise);
  }, []);

  const scheduled = hoursInBed(bedtime, wake);
  const nights = custom ?? Array(5).fill(scheduled);
  let owed = 0;
  const debts = nights.map((hours) => (owed += Math.max(0, OPTIMAL_HOURS - hours)));
  const friday = debts[4];
  const mean = Math.round((nights.reduce((a, b) => a + b, 0) / 5) * 10) / 10;
  const spread = Math.sqrt(nights.reduce((sum, h) => sum + (h - mean) ** 2, 0) / 5);
  const score = Math.round(clamp(100 - (friday / 5) * 13 - spread * 5, 0, 100));

  const schedule = (set: (value: string) => void) => (value: string) => {
    if (!value) return;
    set(value);
    setCustom(null);
  };

  return (
    <LabShell lab="sleep" badge={{ text: `${show(mean)} h a night` }}>
      <LabBanner
        lab="sleep"
        tall
        title="Your week of sleep"
        subtitle="Set a normal school night. The moon shows how rested you'd be by Friday."
        value={score / 100}
        reading={friday ? `${show(friday)} hours short by Friday` : "Rested"}
      >
        <div className="clock-in">
          <label>Lights out<input type="time" value={bedtime} onChange={(e) => schedule(setBedtime)(e.target.value)} /></label>
          <label>Alarm<input type="time" value={wake} onChange={(e) => schedule(setWake)(e.target.value)} /></label>
        </div>
        <p className="clock-out">
          <strong className="round"><RollingNumber value={score} /></strong>
          <span>out of 100. A made-up score that drops with every hour under {OPTIMAL_HOURS} and every uneven night.</span>
        </p>
      </LabBanner>

      <LabBody>
        <SleepWeek
          nights={nights}
          debts={debts}
          custom={custom !== null}
          onNight={(day, hours) => setCustom(nights.map((h, i) => (i === day ? hours : h)))}
          onEven={() => setCustom(null)}
        />
        <Friday hours={mean} />
        <Compare hours={mean} />
        <section className="lab-section">
          <header>
            <h2>Test what sleep does to your brain</h2>
            <p>Eight games. Play one rested, then play it on less sleep. The difference is the point.</p>
          </header>
          <GamesSection />
        </section>
        <PhoneBeforeBed />
        <Weekend friday={friday} />
        <Moments hours={mean} />
        <Science
          intro="Teens need 8 to 10 hours, partly because your brain and body are still being built. Monday on 6 hours feels survivable. By Friday you've missed most of a night, and the tricky part is that you stop noticing how tired you are."
          points={[
            { text: "77% of US high schoolers sleep less than 8 hours on a school night.", cite: "CDC YRBS, 2023", url: "https://www.cdc.gov/yrbs/media/pdf/2023/2023_National_YRBS_Data_Users_Guide508.pdf" },
            { text: "Teens held to 5 hours a night for a week got worse at paying attention every day, and two 9-hour nights didn't fully fix it.", cite: "Lo et al., SLEEP 2016", url: "https://pubmed.ncbi.nlm.nih.gov/26612392/" },
            { text: "Being awake 17 to 19 hours straight slowed people as much as a blood alcohol level of 0.05%.", cite: "Williamson & Feyer, Occup Environ Med 2000", url: "https://pubmed.ncbi.nlm.nih.gov/10984335/" },
            { text: "After about 35 hours awake, the amygdala reacted over 60% more strongly to upsetting pictures.", cite: "Yoo et al., Current Biology 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17956744/" },
            { text: "Sleeping only 3 to 6.5 hours hurts memory. The effect is small, but it shows up across 39 reports.", cite: "Crowley et al., Neurosci Biobehav Rev 2024", url: "https://pubmed.ncbi.nlm.nih.gov/39427809/" },
            { text: "Teens who slept 5 hours or less, or 10 or more, reported more suicidal thoughts and attempts than teens who slept 8. That's a link, not proof of a cause. If you're struggling, call or text 988.", cite: "Fitzgerald et al., J Clin Sleep Med 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21897771/" },
          ]}
          note="This lab counts from 9 hours, the middle of the 8 to 10 recommended for teens. It shows a pattern, not a personal assessment."
        />
      </LabBody>
    </LabShell>
  );
}
