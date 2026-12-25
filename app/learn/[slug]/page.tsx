import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SiteNav, SiteFooter } from "@/components/site/SiteChrome";
import { ARTICLES, articleBySlug } from "@/lib/articles";
import { Cite } from "@/components/labs/kit";
import { labMeta, labVars } from "@/components/labs/labs-meta";
import LabObject from "@/components/three/LabObject";

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = articleBySlug(slug);
  if (!a) return { title: "Article not found" };
  return { title: `${a.question} · The Health Blueprint`, description: a.dek };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = articleBySlug(slug);
  if (!article) notFound();
  const lab = labMeta(article.lab);
  const [opening, ...sections] = article.blocks;

  return (
    <div className="site" style={labVars(article.lab)}>
      <SiteNav active="learn" />
      <main id="main-content" tabIndex={-1}>
        <article className="article">
          <header>
            <Link href="/learn" className="article-back"><ArrowLeft size={18} aria-hidden="true" /> All questions</Link>
            <h1>{article.question}</h1>
            <p>{article.minutes} min read</p>
          </header>
          <p className="article-opening">{opening.p}</p>
          <p className="article-answer">{article.title}</p>
          {sections.map((block) => (
            <section key={block.h}>
              <h2>{block.h}</h2>
              <p>{block.p}</p>
            </section>
          ))}
          <Link href={`/labs/${article.lab}`} className="article-lab" data-object-scope transitionTypes={["open-lab"]}>
            <span>
              <strong>Try it in the {lab.name} lab</strong>
              <span>{lab.description}</span>
              <b className="button button-ink">Open the lab <ArrowRight size={18} aria-hidden="true" /></b>
            </span>
            <span className="article-object"><LabObject id={article.lab} /></span>
          </Link>
          <footer>
            <h2>Sources</h2>
            <ul>{article.sources.map((source) => <li key={source.cite}><Cite {...source} /></li>)}</ul>
          </footer>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
