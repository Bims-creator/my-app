"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { entryDetail, pounds, shortDate, type Entry } from "@/lib/format";
import { cn } from "@/lib/utils";

// One line of a customer's history. Tap Edit to fix a typo or delete the entry,
// so a wrong amount never sits on the slate for good.
export function EntryRow({ entry: e }: { entry: Entry }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [item, setItem] = useState(e.item ?? "");
  const [quantity, setQuantity] = useState(e.quantity ? String(e.quantity) : "");
  const [amount, setAmount] = useState((e.amount_pence / 100).toFixed(2));
  const [paid, setPaid] = useState(e.paid);
  const [dueDate, setDueDate] = useState(e.due_date ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sale = e.kind === "sale";
  const owes = sale && !e.paid;
  const amountPence = Math.round(Number(amount.replace(/[£,\s]/g, "")) * 100);
  const canSave = Number.isFinite(amountPence) && amountPence > 0 && !busy;

  const reset = () => {
    setItem(e.item ?? "");
    setQuantity(e.quantity ? String(e.quantity) : "");
    setAmount((e.amount_pence / 100).toFixed(2));
    setPaid(e.paid);
    setDueDate(e.due_date ?? "");
    setError(null);
    setEditing(false);
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient()
      .from("entries")
      .update(
        sale
          ? {
              item: item.trim() || null,
              quantity: quantity ? Math.max(1, Math.floor(Number(quantity))) : null,
              amount_pence: amountPence,
              paid,
              due_date: !paid && dueDate ? dueDate : null,
            }
          : { amount_pence: amountPence },
      )
      .eq("id", e.id);
    setBusy(false);
    if (error) return setError("Couldn't save that. Please try again.");
    setEditing(false);
    router.refresh();
  };

  const remove = async () => {
    if (!window.confirm(`Delete this ${sale ? "sale" : "payment"} of ${pounds(e.amount_pence)}? This can't be undone.`)) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().from("entries").delete().eq("id", e.id);
    setBusy(false);
    if (error) return setError("Couldn't delete that. Please try again.");
    router.refresh();
  };

  if (!editing) {
    return (
      <li className="flex items-start justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="break-words">{entryDetail(e)}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {shortDate(e.created_at)}
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4"
            >
              Edit
            </button>
          </p>
        </div>
        <p className={cn("shrink-0 font-semibold tabular-nums", e.kind === "payment" ? "text-brand" : owes && "text-owed")}>
          {e.kind === "payment" ? "−" : ""}
          {pounds(e.amount_pence)}
        </p>
      </li>
    );
  }

  return (
    <li className="py-3">
      <form onSubmit={save} className="grid gap-3 rounded-panel border border-brand/40 bg-card p-4">
        <p className="font-semibold">
          Edit {sale ? "sale" : "payment"} from {shortDate(e.created_at)}
        </p>

        {sale && (
          <div className="grid grid-cols-[4.5rem_1fr] gap-2">
            <Field label="Qty">
              <input
                inputMode="numeric"
                value={quantity}
                onChange={(ev) => setQuantity(ev.target.value.replace(/\D/g, ""))}
                placeholder="1"
                className={inputClass(false)}
              />
            </Field>
            <Field label="Item">
              <input value={item} onChange={(ev) => setItem(ev.target.value)} maxLength={80} className={inputClass(false)} />
            </Field>
          </div>
        )}

        <Field label="Amount">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(ev) => setAmount(ev.target.value)}
              className={cn(inputClass(!(amountPence > 0)), "pl-7")}
            />
          </div>
        </Field>

        {sale && (
          <div role="radiogroup" className="flex w-full rounded-control bg-muted p-1">
            {(
              [
                [true, "Paid"],
                [false, "Owes me"],
              ] as const
            ).map(([value, label]) => {
              const active = paid === value;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPaid(value)}
                  className={cn(
                    "press min-h-11 flex-1 rounded-[7px] px-4 text-base font-semibold",
                    active ? (value ? "bg-brand text-cream" : "bg-owed text-white") : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {sale && !paid && (
          <Field label="Due date (optional)">
            <input type="date" value={dueDate} onChange={(ev) => setDueDate(ev.target.value)} className={inputClass(false)} />
          </Field>
        )}

        {error && (
          <p role="alert" className="text-sm font-medium text-owed">
            {error}
          </p>
        )}

        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" onClick={reset} disabled={busy} className="press h-12 rounded-control border border-input font-medium">
            Cancel
          </button>
          <button type="submit" disabled={!canSave} className="press h-12 rounded-control bg-brand font-semibold text-cream disabled:opacity-40">
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="inline-flex min-h-11 items-center justify-self-start text-sm font-medium text-owed underline underline-offset-4"
        >
          Delete this {sale ? "sale" : "payment"}
        </button>
      </form>
    </li>
  );
}

function inputClass(missing: boolean) {
  return cn(
    "h-12 w-full rounded-control border bg-background px-3 text-base tabular-nums outline-none focus-visible:outline-2 focus-visible:outline-ring",
    missing ? "border-owed/60" : "border-input",
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-medium text-muted-foreground">
      {label}
      {children}
    </label>
  );
}
