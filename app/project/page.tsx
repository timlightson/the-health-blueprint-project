import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/site/BrandMark";
import LabCard from "@/components/home/LabCard";
import { LABS, type LabId } from "@/components/labs/labs-meta";
import { DISCLAIMER, GITHUB_URL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "The Project · The Health Blueprint",
  description: "Nine interactive labs that teach teenagers how their bodies work, with the research behind them.",
};

// The page behind QR codes on resumes, applications and posters. Someone who
// has never heard of this should get it in 30 seconds.
const STEPS = [
  { name: "Instagram", line: "One question from everyday life, and the short answer." },
  { name: "This site", line: "The full answer, with a lab you can play with and the studies behind it." },
  { name: "An app", line: "Next: help fitting what you learned into your own routine." },
];
const SHOW: LabId[] = ["breath", "energy", "caffeine"];

export default function ProjectPage() {
  return (
    <div className="site project">
      <header className="nav">
        <div className="nav-bar">
          <Link href="/" className="nav-name" aria-label="The Health Blueprint home">
            <BrandMark size={30} /><span>The Health Blueprint</span>
          </Link>
          <Link href="/" className="button project-open">Open the site <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="page-width">
        <header className="page-head">
          <h1>Health class, except you can play with it.</h1>
          <p>
            Teens hear a lot of health advice and almost none of the reasons. The Health Blueprint turns the reasons into
            nine interactive labs: free, sourced, and built by one person.
          </p>
          <Link href="/labs/sleep" className="button">Try the sleep lab <ArrowRight size={18} aria-hidden="true" /></Link>
        </header>

        <div className="project-labs">
          {SHOW.map((id) => {
            const lab = LABS.find((l) => l.id === id)!;
            return <LabCard key={id} lab={lab} question={lab.headline} />;
          })}
        </div>

        <section>
          <h2>How it fits together</h2>
          <ol className="project-steps">
            {STEPS.map((step) => <li key={step.name}><h3>{step.name}</h3><p>{step.line}</p></li>)}
          </ol>
        </section>

        <section className="about-end">
          <h2>Everything is open.</h2>
          <p>The code is public, and the studies are named next to the findings they back.</p>
          <div>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="button">Read the code <ArrowUpRight size={18} aria-hidden="true" /></a>
            <Link href="/about" className="button button-quiet">The full story</Link>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="button button-quiet">{INSTAGRAM_HANDLE}</a>
          </div>
          <p className="about-note">{DISCLAIMER}</p>
        </section>
      </main>
    </div>
  );
}
