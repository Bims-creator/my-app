"use client";

import { useEffect } from "react";
import Link from "next/link";

// Shown when a page can't load, usually because the database can't be reached.
// Never show an empty slate instead: "nobody owes you anything" would be wrong.
export function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-10">
      <h1 className="font-display text-2xl font-semibold">Can&apos;t load your slate right now</h1>
      <p className="mt-2 text-muted-foreground">
        Your records are safe. We just couldn&apos;t reach them. Check your connection, then try again in a minute.
      </p>
      <button
        type="button"
        onClick={retry}
        className="press mt-6 flex h-12 w-full items-center justify-center rounded-control bg-brand text-base font-semibold text-cream"
      >
        Try again
      </button>
      <Link href="/" className="mt-3 inline-flex min-h-11 items-center justify-center text-sm font-medium text-brand underline underline-offset-4">
        Go to the home page
      </Link>
    </main>
  );
}
