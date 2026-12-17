"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const TABLES = [
  "branches",
  "menu_items",
  "ingredients",
  "orders",
  "riders",
  "deliveries",
  "delivery_pings",
  "staff",
  "delivery_pricing_config",
];

type Row = { table: string; count: number | null; error?: string };

export default function DbTestPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "fail">("loading");

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setState("fail");
      return;
    }
    let alive = true;
    (async () => {
      const out: Row[] = [];
      for (const table of TABLES) {
        const { count, error } = await supabase
          .from(table)
          .select("*", { count: "exact", head: true });
        if (!alive) return;
        out.push({ table, count: count ?? 0, error: error?.message });
      }
      setRows(out);
      setState("ok");
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold text-white">Cloud connection test</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Live check that the app can reach your Supabase database.
      </p>

      {!isSupabaseConfigured && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <XCircle className="size-5" />
          Environment variables missing. Add NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel, then redeploy.
        </div>
      )}

      {isSupabaseConfigured && state === "loading" && (
        <div className="mt-6 flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="size-4 animate-spin" /> Contacting Supabase…
        </div>
      )}

      {state === "ok" && (
        <div className="glass mt-6 divide-y divide-white/5 rounded-2xl">
          {rows.map((r) => (
            <div key={r.table} className="flex items-center justify-between px-4 py-3">
              <span className="font-mono text-sm text-zinc-200">{r.table}</span>
              {r.error ? (
                <span className="flex items-center gap-1.5 text-xs text-red-400">
                  <XCircle className="size-4" /> {r.error}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                  <CheckCircle2 className="size-4" /> {r.count} rows
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}