import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { labMeta, type LabId } from "@/components/labs/labs-meta";
import { DISCLAIMER } from "@/lib/site";

/**
 * The bar above every lab. Going back lands on this lab's own card, so the
 * header can shrink back into it.
 */
export function LabHeader({ lab, badge }: { lab: LabId; badge?: ReactNode }) {
  return (
    <header className="nav">
      <div className="nav-bar lab-nav">
        <Link
          href={`/#lab-${lab}`}
          className="lab-nav-back"
          aria-label="Back to all labs"
          transitionTypes={["close-lab"]}
        >
          <ArrowLeft size={19} aria-hidden="true" />
          <span>All labs</span>
        </Link>
        <span className="lab-nav-name">{labMeta(lab).name}</span>
        <div className="lab-nav-badge">{badge}</div>
      </div>
    </header>
  );
}

/** The bar above a page one level inside a lab. */
export function SubHeader({ href, back, name }: { href: string; back: string; name: string }) {
  return (
    <header className="nav">
      <div className="nav-bar lab-nav">
        <Link href={href} className="lab-nav-back" aria-label={`Back to ${back}`}>
          <ArrowLeft size={19} aria-hidden="true" />
          <span>{back}</span>
        </Link>
        <span className="lab-nav-name">{name}</span>
      </div>
    </header>
  );
}

/** A live number from the lab, kept in view while you scroll. */
export function HeaderBadge({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <span className="round" style={{ color }}>
      {children}
    </span>
  );
}

export function LabFooter() {
  return (
    <footer className="lab-foot">
      <p>{DISCLAIMER}</p>
      <nav aria-label="Footer">
        <Link href="/learn">Read the explainers</Link>
        <Link href="/#blueprints">All labs</Link>
      </nav>
    </footer>
  );
}
