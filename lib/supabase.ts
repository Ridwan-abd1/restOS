import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

/** True only when both env vars are present. */
export const isSupabaseConfigured = url.startsWith("http") && key.length > 20;

/**
 * The one and only Supabase client.
 * `null` when env vars are missing, so pages can fall back
 * to localStorage instead of crashing.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, key)
  : null;

/** Fire-and-forget insert that never throws. Returns true on success. */
export async function cloudInsert(
  table: string,
  row: Record<string, unknown>
): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from(table).insert(row);
    if (error) {
      console.warn("[cloud] insert failed:", table, error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[cloud] insert error:", table, err);
    return false;
  }
}