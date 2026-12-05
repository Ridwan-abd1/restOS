"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";

export default function DbCheckPage() {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const { error } = await supabase
          .from("menu_items")
          .select("id", { count: "exact", head: true });

        if (error) {
          setStatus("error");
          setMessage(error.message);
        } else {
          setStatus("ok");
          setMessage("Connected to Supabase. menu_items table is reachable.");
        }
      } catch (e) {
        setStatus("error");
        setMessage(e instanceof Error ? e.message : "Unknown error");
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-4">Supabase Connection Test</h1>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6">
            {status === "loading" && (
              <p className="text-zinc-400 animate-pulse">Testing connection...</p>
            )}
            {status === "ok" && (
              <div>
                <p className="text-emerald-400 font-semibold text-lg">✅ Connected</p>
                <p className="text-zinc-400 text-sm mt-2">{message}</p>
              </div>
            )}
            {status === "error" && (
              <div>
                <p className="text-red-400 font-semibold text-lg">❌ Connection Failed</p>
                <p className="text-zinc-400 text-sm mt-2 font-mono">{message}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}