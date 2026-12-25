import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, Github, Instagram } from "lucide-react";
import { BrandMark } from "@/components/site/BrandMark";
import { LABS, labVars } from "@/components/labs/labs-meta";
import { DISCLAIMER, GITHUB_URL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Links · The Health Blueprint",
  description: "Start with tonight's sleep, pick one of nine labs, or read a three-minute answer.",
};

// The link in the Instagram bio. One thumb-friendly column, labs first.
export default function LinksPage() {
  return (
    <main id="main-content" tabIndex={-1} className="links">
      <header>
        <BrandMark size={60} />
        <h1>The Health Blueprint</h1>
        <p>Health lessons school never taught you.</p>
      </header>

      <Link href="/labs/sleep" className="links-lead" style={labVars("sleep")}>
        <span><strong>What does your week of sleep add up to?</strong>Set your bedtime and find out</span>
        <Image src="/images/labs/objects/sleep.webp" alt="" width={1080} height={1080} priority />
      </Link>

      <nav aria-label="Labs" className="links-labs">
        {LABS.filter((lab) => lab.id !== "sleep").map((lab) => (
          <Link key={lab.id} href={`/labs/${lab.id}`} style={labVars(lab.id)}>
            <Image src={`/images/labs/objects/${lab.id}.webp`} alt="" width={1080} height={1080} />
            {lab.name}
          </Link>
        ))}
      </nav>

      <nav aria-label="More" className="links-more">
        <Link href="/learn">Read the three-minute answers</Link>
        <Link href="/about">Why this exists</Link>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"><Instagram size={20} aria-hidden="true" /> {INSTAGRAM_HANDLE} <ArrowUpRight size={18} aria-hidden="true" /></a>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer"><Github size={20} aria-hidden="true" /> See the code <ArrowUpRight size={18} aria-hidden="true" /></a>
      </nav>
      <p>{DISCLAIMER}</p>
    </main>
  );
}
