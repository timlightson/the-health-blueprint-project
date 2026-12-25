import Link from "next/link";
import { ArrowRight } from "lucide-react";
import BedtimeSky from "@/components/home/BedtimeSky";
import Catalog from "@/components/home/Catalog";
import LabObject from "@/components/three/LabObject";
import { labVars } from "@/components/labs/labs-meta";
import { SiteNav, SiteFooter } from "@/components/site/SiteChrome";
import { ARTICLES } from "@/lib/articles";

export default function HomePage() {
  return (
    <div className="site">
      <SiteNav active="explore" />
      <main id="main-content" tabIndex={-1}>
        <BedtimeSky />
        <Catalog />

        <section className="reads page-width">
          <div className="reads-head">
            <h2>Got three minutes?</h2>
            <p>One question at a time, answered straight, with the research behind it.</p>
          </div>
          <ul>
            {ARTICLES.map((article) => (
              <li key={article.slug}>
                <Link
                  href={`/learn/${article.slug}`}
                  className="read"
                  style={labVars(article.lab)}
                  data-object-scope
                >
                  <span className="read-object">
                    <LabObject id={article.lab} zoom={1.12} />
                  </span>
                  <span className="read-words">
                    <strong>{article.question}</strong>
                    <span>{article.minutes} min read</span>
                  </span>
                  <ArrowRight size={24} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="purpose page-width">
          <h2>Every model here leaves something out.</h2>
          <div>
            <p>
              That&apos;s how you make a body simple enough to play with. So each
              lab tells you what it simplifies, and names the studies its numbers
              come from. Go check them.
            </p>
            <Link href="/about" className="button button-quiet">
              How this gets made <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
