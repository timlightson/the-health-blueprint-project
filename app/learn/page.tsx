import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { MotionToggle } from "@/components/home/CoverMotion";
import { labVars } from "@/components/labs/labs-meta";
import { SiteFooter, SiteNav } from "@/components/site/SiteChrome";
import LabObject from "@/components/three/LabObject";
import { ARTICLES } from "@/lib/articles";

export const metadata: Metadata = {
  title: "Learn · The Health Blueprint",
  description: "Short, sourced answers to questions you actually have. Each one comes with a lab to try it in.",
};

export default function LearnIndex() {
  return (
    <div className="site">
      <SiteNav active="learn" />
      <main id="main-content" tabIndex={-1} className="page-width learn">
        <header className="page-head">
          <h1>Make sense of yourself.</h1>
          <p>Start with a question. Get a straight answer in a few minutes. Then go mess with the lab behind it.</p>
          <MotionToggle />
        </header>
        <ul className="stories">
          {ARTICLES.map((article) => (
            <li key={article.slug}>
              <Link href={`/learn/${article.slug}`} className="story" style={labVars(article.lab)} data-object-scope>
                <div className="story-words">
                  <span>{article.minutes} min read</span>
                  <h2>{article.question}</h2>
                  <p>{article.dek}</p>
                  <b>Read it <ArrowRight size={19} aria-hidden="true" /></b>
                </div>
                <div className="story-object"><LabObject id={article.lab} /></div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
