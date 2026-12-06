"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { CompassIcon } from "@/components/icons";

// Shown when a page throws (e.g. the database is unreachable or a query fails).
// Next.js 16 passes `retry`, which re-fetches and re-renders the page.
// After a new deploy, a tab that was already open still has the old page's code: its
// buttons point at server actions (and JS files) that no longer exist. A reload fixes it,
// so do that once automatically instead of showing "Oops".
const STALE_DEPLOY = /Server Action|Failed to find|ChunkLoadError|Loading chunk|dynamically imported module/i;

export default function ErrorPage({ error, retry }) {
  useEffect(() => {
    console.error(error);
    // The 1-minute guard stops a reload loop if the error isn't actually fixed by reloading
    const last = Number(sessionStorage.getItem("reloaded-after-deploy") ?? 0);
    if (STALE_DEPLOY.test(error?.message ?? "") && Date.now() - last > 60_000) {
      sessionStorage.setItem("reloaded-after-deploy", String(Date.now()));
      window.location.reload();
    }
  }, [error]);

  return (
    <main className="page-narrow flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="font-display text-6xl text-accent">Oops</p>
      <h1 className="font-display text-3xl">Something went wrong</h1>
      <p className="max-w-sm text-ink-soft">
        That didn&apos;t load properly. It&apos;s usually a brief connection problem, so try again.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button onClick={() => retry()} className="btn btn-primary">
          Try again
        </button>
        <Link href="/browse" className="btn btn-outline">
          <CompassIcon className="size-4" />
          Back to browsing
        </Link>
      </div>
    </main>
  );
}
