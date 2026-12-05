"use client";

import { useState } from "react";
import { Cloud, Database, HardDrive, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { clearLocalStorage, deleteAllSupabaseData, loadDemoData } from "@/lib/seed-data";

export default function DataControlPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (key: string, fn: () => Promise<void>, success: string) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
      setMessage({ ok: true, text: success });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Something went wrong" });
    } finally {
      setBusy(null);
    }
  };

  const handleLoad = () => {
    if (!window.confirm("Load fresh demo data into Supabase? This replaces whatever is there now.")) return;
    run("load", loadDemoData, "✅ Fresh demo data loaded (14 menu items, 10 ingredients, 3 suppliers, 8 orders).");
  };

  const handleDeleteAll = () => {
    if (!window.confirm("Delete ALL Supabase data? This cannot be undone.")) return;
    run("delete", deleteAllSupabaseData, "✅ All Supabase tables cleared.");
  };

  const handleClearLocal = () => {
    if (!window.confirm("Clear the browser's old local data? This also resets settings like currency.")) return;
    run("local", async () => clearLocalStorage(), "✅ Local storage cleared. Refresh the page to see the effect.");
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Database className="w-8 h-8 text-emerald-400" /> Data Control
          </h1>
          <p className="text-zinc-400 mt-1">Reset the database or load fresh demo data.</p>
        </div>

        {/* Supabase card */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Cloud className="w-5 h-5 text-emerald-400" /> Supabase (live database)
            </h2>
            <p className="text-sm text-zinc-400">
              This is the shared database that will power QR ordering, the kitchen display, and delivery.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button onClick={handleLoad} disabled={busy !== null} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 flex-1">
                <RefreshCw className={`w-4 h-4 ${busy === "load" ? "animate-spin" : ""}`} />
                {busy === "load" ? "Loading..." : "Load Fresh Demo Data"}
              </Button>
              <Button onClick={handleDeleteAll} disabled={busy !== null} variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10 gap-2 flex-1">
                <Trash2 className="w-4 h-4" />
                {busy === "delete" ? "Deleting..." : "Delete All Data"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Legacy local storage card */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-amber-400" /> Legacy local data
            </h2>
            <p className="text-sm text-zinc-400">
              The old single-device data stored in this browser. Clear it if its messy or conflicting.
            </p>
            <Button onClick={handleClearLocal} disabled={busy !== null} variant="outline" className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10 gap-2">
              <Trash2 className="w-4 h-4" />
              {busy === "local" ? "Clearing..." : "Clear Browser Local Data"}
            </Button>
          </CardContent>
        </Card>

        {/* Status message */}
        {message && (
          <div className={`rounded-lg border p-4 text-sm ${message.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-red-500/40 bg-red-500/10 text-red-300"}`}>
            {message.text}
          </div>
        )}
      </div>
    </div>
  );
}