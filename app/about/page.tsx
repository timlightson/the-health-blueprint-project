import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { SiteFooter, SiteNav } from "@/components/site/SiteChrome";
import LabObject from "@/components/three/LabObject";
import { labVars } from "@/components/labs/labs-meta";
import { GITHUB_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "About · The Health Blueprint",
  description: "Why The Health Blueprint exists, how the labs get made, and the rules every page follows.",
};

const RULES = [
  { title: "Numbers come from somewhere.", body: "Findings name the study they came from, and most link straight to it." },
  { title: "Estimates say they're estimates.", body: "When a lab simplifies or guesses, it tells you so on the page. None of it is a reading of you." },
  { title: "No scare tactics.", body: "The point is to show you how your body works, not to frighten you into habits." },
  { title: "Free, with no account.", body: "Open a lab, mess with it, leave whenever you want." },
];

export default function AboutPage() {
  return (
    <div className="site">
      <SiteNav active="about" />
      <main id="main-content" tabIndex={-1} className="about page-width">
        <header className="page-head">
          <h1>Health lessons school never taught you.</h1>
          <p>You&apos;ve been told to sleep more and drink water your whole life. Almost nobody tells you why.</p>
        </header>

        <section className="about-why">
          <div className="about-object" style={labVars("focus")} data-object-scope><LabObject id="focus" /></div>
          <div>
            <h2>So here&apos;s the why, and you can poke at it.</h2>
            <p>
              Each lab takes one part of your body and turns it into something you can move. Drag your bedtime later and
              watch the week fill up with lost hours. Drop a coffee into your afternoon and see what&apos;s left at midnight.
            </p>
            <p>
              You remember what you mess with. That&apos;s the whole idea.
            </p>
          </div>
        </section>

        <section>
          <h2>The rules every page follows</h2>
          <ul className="about-rules">
            {RULES.map((rule) => <li key={rule.title}><h3>{rule.title}</h3><p>{rule.body}</p></li>)}
          </ul>
        </section>

        <section className="about-end">
          <h2>Built by one person, in the open.</h2>
          <p>
            Find a mistake? The code is public, so you can see exactly how every model works and point at the line that&apos;s wrong.
          </p>
          <div>
            <Link href="/#blueprints" className="button">Pick a lab <ArrowRight size={18} aria-hidden="true" /></Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="button button-quiet">See the code</a>
          </div>
          <p className="about-note">
            This is for learning, not diagnosis or treatment. If something feels wrong with your health, talk to a doctor, not a website.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
