import { createClient } from "@/lib/supabase/server";
import { londonDate, type Entry } from "@/lib/format";

// "Download my records": every sale and payment as a CSV file that opens in Excel or Google Sheets.
// Row-level security means a trader only ever gets their own rows.

const PAGE = 1000; // Supabase returns at most 1000 rows per request

export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return new Response("Sign in first.", { status: 401 });

  const { data: customers, error: customersError } = await supabase.from("customers").select("id, name, mobile");
  if (customersError) return failed();

  const entries: Entry[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("entries")
      .select("*")
      .order("created_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return failed();
    entries.push(...(data as Entry[]));
    if (data.length < PAGE) break;
  }

  const byId = new Map(customers.map((c) => [c.id, c]));
  const rows = [
    ["Date", "Customer", "Customer mobile", "Type", "Item", "Quantity", "Amount (£)", "Paid", "Due date", "What you said"],
    ...entries.map((e) => {
      const c = byId.get(e.customer_id);
      return [
        londonDate(new Date(e.created_at)),
        c?.name ?? "",
        c?.mobile ?? "",
        e.kind === "sale" ? "Sale" : "Payment",
        e.item ?? "",
        e.quantity ?? "",
        (e.amount_pence / 100).toFixed(2),
        e.paid ? "Yes" : "No",
        e.due_date ?? "",
        e.source_text ?? "",
      ];
    }),
  ];
  // The byte-order mark makes Excel read £ and accented names correctly.
  const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tally-records-${londonDate()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

function failed() {
  return new Response("Couldn't load your records. Please try again in a minute.", { status: 503 });
}

// Quote every text cell. A cell starting with = + - @ would run as a formula in a spreadsheet,
// so it gets a leading apostrophe. Numbers go out as they are.
function cell(value: string | number): string {
  if (typeof value === "number") return String(value);
  if (/^\d+(\.\d+)?$/.test(value)) return value;
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
