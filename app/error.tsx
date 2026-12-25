"use client";

import { useEffect } from "react";
import Link from "next/link";
import { labVars } from "@/components/labs/labs-meta";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main id="main-content" tabIndex={-1} className="lost is-plain" style={labVars("stress")}>
      <div>
        <h1>This page stopped working.</h1>
        <p>That&apos;s on us, not you. Trying again usually fixes it.</p>
        <div className="lost-links">
          <button type="button" className="button button-ink" onClick={reset}>Try again</button>
          <Link href="/" className="button button-clear">Go home</Link>
        </div>
      </div>
    </main>
  );
}
