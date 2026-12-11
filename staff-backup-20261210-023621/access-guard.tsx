"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Delete, KeyRound, Lock, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMounted } from "@/lib/use-mounted";
import { useStaff } from "@/lib/staff/use-staff";
import { instrumentStorage, isIdle, logActivity, recoverOwner, signIn, signOut, touch, type StaffMember } from "@/lib/staff/store";
import { ROLE_LABEL, isPublicPath, roleHome, routePermission, can } from "@/lib/staff/permissions";
import { cn } from "@/lib/utils";

/**
 * Wrap the pages in this (see app/layout.tsx). It:
 * - starts the automatic activity logging,
 * - asks for a staff sign-in when staff accounts are switched on,
 * - blocks pages the signed-in role may not open,
 * - locks the screen after a few idle minutes.
 * Rider and customer pages (/driver, /track, /order-online) are never affected.
 */
export default function AccessGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const mounted = useMounted();
  const { current, modeOn } = useStaff();
  const loggedDenied = useRef("");

  useEffect(() => {
    instrumentStorage();
  }, []);

  // keep "last active" fresh, and lock the screen when nobody has touched it for a while
  const signedIn = !!current;
  useEffect(() => {
    if (!signedIn) return;
    const bump = () => touch();
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const timer = setInterval(() => {
      if (isIdle()) signOut("idle");
    }, 15000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(timer);
    };
  }, [signedIn]);

  const needed = routePermission(pathname);
  const denied = modeOn && !!current && needed !== null && !can(current.role, needed);

  useEffect(() => {
    if (denied && current && loggedDenied.current !== `${current.id}:${pathname}`) {
      loggedDenied.current = `${current.id}:${pathname}`;
      logActivity("access_denied", `Tried to open ${pathname} (not allowed for ${ROLE_LABEL[current.role]})`, { target: pathname });
    }
  }, [denied, current, pathname]);

  if (isPublicPath(pathname)) return <>{children}</>;
  if (!mounted) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="glass-flat h-40 animate-pulse rounded-2xl" />
      </div>
    );
  }
  if (!modeOn) return <>{children}</>;
  if (!current) return <SignIn />;
  if (denied) return <NoAccess role={current.role} />;
  return <>{children}</>;
}

/* ------------------------------------------------------------------ */

function NoAccess({ role }: { role: StaffMember["role"] }) {
  const router = useRouter();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <div className="glass-brand mb-4 flex size-14 items-center justify-center rounded-2xl">
        <ShieldAlert className="size-7" />
      </div>
      <h1 className="text-xl font-bold text-white">This page is not part of your role</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        As {ROLE_LABEL[role].toLowerCase()}, you cannot open it. If you need access, ask the owner.
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={() => router.push(roleHome(role))}>Go to my page</Button>
        <Button variant="outline" onClick={() => signOut()}>Switch user</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PinPad({ onComplete, disabled }: { onComplete: (pin: string) => Promise<void>; disabled?: boolean }) {
  const [pin, setPin] = useState("");
  const busy = useRef(false);

  const press = (d: string) => {
    if (disabled || busy.current) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      busy.current = true;
      void onComplete(next).finally(() => {
        busy.current = false;
        setPin("");
      });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="w-full max-w-[16rem]">
      <div className="mb-6 flex justify-center gap-3" aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "size-3.5 rounded-full border transition-colors",
              i < pin.length ? "border-brand-deep bg-brand-deep" : "border-white/30"
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => press(d)}
            disabled={disabled}
            className="glass-flat h-14 rounded-xl text-xl font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-40"
         >
            {d}
          </button>
        ))}
        <span />
        <button
          type="button"
          onClick={() => press("0")}
          disabled={disabled}
          className="glass-flat h-14 rounded-xl text-xl font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-40"
       >
          0
        </button>
        <button
          type="button"
          aria-label="Delete"
          onClick={() => setPin((p) => p.slice(0, -1))}
          className="flex h-14 items-center justify-center rounded-xl text-zinc-400 hover:text-white"
       >
          <Delete className="size-5" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SignIn() {
  const router = useRouter();
  const { members } = useStaff();
  const [who, setWho] = useState<StaffMember | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [recover, setRecover] = useState(false);
  const [code, setCode] = useState("");
  const [newPin, setNewPin] = useState("");

  const active = members.filter((m) => m.active);

  const attempt = async (pin: string) => {
    if (!who) return;
    const r = await signIn(who.id, pin);
    if (r.ok) {
      setMessage(null);
      // stay on the current page if this role may open it, otherwise go to the role's own page
      const perm = routePermission(window.location.pathname);
      router.replace(perm && !can(r.member.role, perm) ? roleHome(r.member.role) : window.location.pathname);
    } else if (r.reason === "wrong") {
      setMessage(`Wrong PIN. ${r.attemptsLeft} ${r.attemptsLeft === 1 ? "try" : "tries"} left.`);
    } else if (r.reason === "locked") {
      setMessage(`Too many wrong PINs. Try again in ${r.minutes} minute${r.minutes === 1 ? "" : "s"}.`);
    } else {
      setMessage("This account is switched off.");
    }
  };

  const doRecover = async () => {
    try {
      await recoverOwner(code, newPin);
      setRecover(false);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not recover");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto p-4" style={{ background: "var(--base)" }}>
      <div className="glass-strong w-full max-w-md rounded-3xl p-8 text-center">
        <div className="glass-brand mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl">
          {who ? <Lock className="size-6" /> : <KeyRound className="size-6" />}
        </div>

        {recover ? (
          <>
            <h1 className="text-xl font-bold text-white">Owner recovery</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter the recovery code you saved when staff accounts were set up, and choose a new PIN.
            </p>
            <div className="mt-5 space-y-3 text-left">
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" className="text-center tracking-widest" />
              <Input
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="New 4-digit PIN"
                inputMode="numeric"
                type="password"
                className="text-center"
              />
            </div>
            {message && <p className="mt-3 text-sm text-red-400">{message}</p>}
            <div className="mt-5 flex justify-center gap-2">
              <Button variant="ghost" onClick={() => { setRecover(false); setMessage(null); }}>Back</Button>
              <Button disabled={code.length <12 || newPin.length !== 4} onClick={doRecover}>Set new PIN</Button>
            </div>
          </>
        ) : !who ? (
          <>
            <h1 className="text-xl font-bold text-white">Who is working?</h1>
            <p className="mt-1 text-sm text-muted-foreground">Tap your name, then enter your PIN.</p>
            <div className="mt-6 grid max-h-72 grid-cols-2 gap-3 overflow-y-auto pr-1">
              {active.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setWho(m); setMessage(null); }}
                  className="glass-flat flex items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-white/10"
               >
                  <span className="glass-brand flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold">
                    {m.name[0]}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-white">{m.name}</span>
                    <span className="block text-[11px] text-zinc-500">{ROLE_LABEL[m.role]}</span>
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setRecover(true); setMessage(null); }}
              className="mt-6 text-xs text-zinc-500 underline hover:text-zinc-300"
           >
              Owner forgot the PIN?
            </button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-white">Hi {who.name}</h1>
            <p className="mb-6 mt-1 text-sm text-muted-foreground">Enter your PIN</p>
            <div className="flex justify-center">
              <PinPad onComplete={attempt} />
            </div>
            <p className={cn("mt-4 min-h-5 text-sm", message ? "text-red-400" : "text-transparent")}>{message ?? "."}</p>
            <Button variant="ghost" onClick={() => { setWho(null); setMessage(null); }}>Not you? Go back</Button>
          </>
        )}
      </div>
    </div>
  );
}
/* END OF ACCESS-GUARD.TSX */