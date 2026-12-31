"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { plural } from "@/lib/format";

// Rename a customer (a misheard name, say), or delete them and everything recorded for them.
export function CustomerActions({ customerId, name, entryCount }: { customerId: string; name: string; entryCount: number }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clean = value.trim().replace(/\s+/g, " ");

  const rename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean || clean === name) return setRenaming(false);
    setBusy(true);
    setError(null);
    const { error } = await createClient().from("customers").update({ name: clean }).eq("id", customerId);
    setBusy(false);
    if (error) {
      return setError(
        error.code === "23505" ? `You already have a customer called ${clean}.` : "Couldn't rename them. Please try again.",
      );
    }
    setRenaming(false);
    router.refresh();
  };

  const remove = async () => {
    const what = entryCount > 0 ? ` and ${plural(entryCount, "entry", "entries")}` : "";
    if (!window.confirm(`Delete ${name}${what}? This can't be undone.`)) return;
    setBusy(true);
    setError(null);
    // Entries and reminders for this customer go with them (on delete cascade).
    const { error } = await createClient().from("customers").delete().eq("id", customerId);
    if (error) {
      setBusy(false);
      return setError("Couldn't delete them. Please try again.");
    }
    router.replace("/owes");
    router.refresh();
  };

  return (
    <section className="mt-8 border-t pt-4">
      {renaming ? (
        <form onSubmit={rename} className="flex gap-2">
          <input
            autoFocus
            maxLength={60}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label="Customer's name"
            className="h-12 min-w-0 flex-1 rounded-control border border-input bg-card px-3 text-base outline-none focus-visible:outline-2 focus-visible:outline-ring"
          />
          <button disabled={busy || !clean} className="press h-12 min-w-24 rounded-control bg-brand px-5 font-semibold text-cream disabled:opacity-40">
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-x-5">
          <button
            type="button"
            onClick={() => setRenaming(true)}
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline underline-offset-4"
          >
            Rename {name}
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="inline-flex min-h-11 items-center text-sm font-medium text-owed underline underline-offset-4"
          >
            {busy ? "Deleting…" : "Delete customer"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-owed">
          {error}
        </p>
      )}
    </section>
  );
}
