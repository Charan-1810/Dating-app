"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { CompassIcon } from "@/components/icons";

// Shown when a page throws (e.g. the database is unreachable or a query fails).
// Next.js 16 passes `retry`, which re-fetches and re-renders the page.
export default function ErrorPage({ error, retry }) {
  useEffect(() => {
    console.error(error);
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
