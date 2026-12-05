"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * false on the server and during the first browser render, true right after.
 * Use it to show a loading skeleton first, then read localStorage safely,
 * with no hydration warnings:
 *
 *   const mounted = useMounted();
 *   if (!mounted) return <Skeleton />;
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
