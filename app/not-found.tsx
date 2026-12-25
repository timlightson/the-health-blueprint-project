import type { Metadata } from "next";
import Link from "next/link";
import LabObject from "@/components/three/LabObject";
import { labVars } from "@/components/labs/labs-meta";
import { SiteFooter, SiteNav } from "@/components/site/SiteChrome";

export const metadata: Metadata = { title: "Page not found · The Health Blueprint" };

export default function NotFound() {
  return (
    <>
      <SiteNav />
      <main id="main-content" tabIndex={-1} className="lost" style={labVars("vision")}>
        <div className="lost-object" data-object-scope>
          <LabObject id="vision" value={0.05} priority />
        </div>
        <div>
          <h1>We can&apos;t see that page either.</h1>
          <p>The link may be old, or there&apos;s a typo in it. The labs are all still here.</p>
          <div className="lost-links">
            <Link href="/#blueprints" className="button button-ink">See all nine labs</Link>
            <Link href="/" className="button button-clear">Go home</Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
