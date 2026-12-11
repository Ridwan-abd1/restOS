"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { STAFF_EVENT, currentStaff, getStaff, staffSnapshot } from "./store";
import { can as roleCan, type Permission } from "./permissions";

function subscribe(cb: () => void) {
  window.addEventListener(STAFF_EVENT, cb);
  window.addEventListener("storage", cb); // other tabs
  return () => {
    window.removeEventListener(STAFF_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/**
 * Who is signed in, and what they may do.
 *   const { current, can } = useStaff();
 *   {can("menu_edit") && <Button>Edit price</Button>}
 * While staff accounts are switched off, can() is always true, so the app behaves as before.
 */
export function useStaff() {
  const snap = useSyncExternalStore(subscribe, staffSnapshot, () => "|");
  const state = useMemo(() => {
    const members = getStaff();
    return { members, current: currentStaff(), modeOn: members.length> 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);
  const can = useCallback((p: Permission) => !state.modeOn || roleCan(state.current?.role, p), [state]);
  return { ...state, can };
}