import Link from "next/link";
import { BrandMark } from "@/components/site/BrandMark";
import {
  DISCLAIMER,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  GITHUB_URL,
} from "@/lib/site";

type Section = "explore" | "learn" | "about";

const LINKS: { id: Section; href: string; label: string }[] = [
  { id: "explore", href: "/#blueprints", label: "Explore" },
  { id: "learn", href: "/learn", label: "Learn" },
  { id: "about", href: "/about", label: "About" },
];

export function SiteNav({ active }: { active?: Section }) {
  return (
    <header className="nav">
      <div className="nav-bar">
        <Link href="/" className="nav-name" aria-label="The Health Blueprint home">
          <BrandMark size={30} />
          <span>The Health Blueprint</span>
        </Link>
        <nav aria-label="Primary">
          {LINKS.map((link) => (
            <Link
              key={link.id}
              href={link.href}
              aria-current={active === link.id ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="page-width">
        <Link href="/" className="foot-name">
          The Health Blueprint
        </Link>
        <div className="foot-row">
          <p>{DISCLAIMER}</p>
          <nav aria-label="Footer">
            <Link href="/about">About</Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
              {INSTAGRAM_HANDLE}
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
