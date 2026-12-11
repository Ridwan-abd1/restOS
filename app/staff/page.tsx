"use client";

import { useState } from "react";
import { Check, Copy, Database, KeyRound, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, PageShell } from "@/components/page-header";
import { Banner, Panel } from "@/components/intel/ui";
import { useMounted } from "@/lib/use-mounted";
import { useStaff } from "@/lib/staff/use-staff";
import {
  DEMO_STAFF, createStaff, getStaffSettings, resetPin, saveStaffSettings, seedDemoStaff, setupOwner,
  turnOffStaffMode, updateStaff, verifyCurrentPin, type StaffMember,
} from "@/lib/staff/store";
import { PERMISSIONS, ROLES, ROLE_BLURB, ROLE_LABEL, ROLE_PERMISSIONS, type Permission, type Role } from "@/lib/staff/permissions";
import { cn } from "@/lib/utils";

const selectCls = "glass-input h-9 rounded-lg px-2 text-sm [&>option]:bg-popover [&>option]:text-foreground";

export default function StaffPage() {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <>
        <PageHeader icon={Users} title="Staff and roles" description="Who can sign in, and what each person is allowed to do." />
        <PageShell><div className="glass-flat h-64 animate-pulse rounded-2xl" /></PageShell>
      </>
    );
  }
  return <StaffBody />;
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  return {
    copied,
    copy: async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        /* clipboard blocked */
      }
    },
  };
}

function StaffBody() {
  const { modeOn, current, members } = useStaff();
  const [recovery, setRecovery] = useState<string | null>(null);
  return (
    <>
      <PageHeader icon={Users} title="Staff and roles" description="Who can sign in, and what each person is allowed to do." />
      <PageShell className="space-y-6">
        {recovery ? (
          <RecoveryCode code={recovery} onDone={() => setRecovery(null)} />
        ) : !modeOn ? (
          <Setup onCreated={setRecovery} />
        ) : current ? (
          <Manage members={members} me={current} />
        ) : null}
      </PageShell>
    </>
  );
}

function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const { copied, copy } = useCopy();
  return (
    <Panel title="Save your recovery code" icon={KeyRound} description="If you ever forget your PIN, this code is the only way back in. Write it on paper and keep it somewhere safe. It is shown only once.">
      <p className="glass-brand rounded-xl p-5 text-center text-3xl font-bold tracking-[0.2em]">{code}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => copy(code)} className="gap-2">
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
        </Button>
        <Button size="lg" onClick={onDone}>I have saved it</Button>
      </div>
    </Panel>
  );
}

function Setup({ onCreated }: { onCreated: (code: string) => void }) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setError(null);
    if (pin !== again) return setError("The two PINs are different.");
    setBusy(true);
    try {
      const r = await setupOwner(name, pin);
      onCreated(r.recoveryCode);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Banner level="info" title="Staff accounts are switched off">
        Right now anyone using this computer can open every page. Switch them on to give each person a PIN and a role.
      </Banner>
      <Panel title="Create the owner account" icon={ShieldCheck} description="You are the owner. You can see everything and add the rest of the team after this.">
        <div className="grid max-w-md gap-4">
          <label className="block text-sm text-muted-foreground">Your name
            <Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aline Mukamana" />
          </label>
          <label className="block text-sm text-muted-foreground">Choose a 4-digit PIN
            <Input className="mt-1.5" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} />
          </label>
          <label className="block text-sm text-muted-foreground">Type it again
            <Input className="mt-1.5" type="password" inputMode="numeric" value={again} onChange={(e) => setAgain(e.target.value.replace(/\D/g, "").slice(0, 4))} />
          </label>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button size="lg" disabled={busy || !name.trim() || pin.length !== 4} onClick={go} className="gap-2">
            <ShieldCheck className="size-4" /> Switch on staff accounts
          </Button>
        </div>
      </Panel>
      <Panel title="Just trying it?" icon={Database} description="Load 10 demo staff and a 30-day activity history built from your demo orders. You are signed in as the demo owner.">
        <Button variant="outline" onClick={() => seedDemoStaff()} className="gap-2">
          <Database className="size-4" /> Load demo staff and activity
        </Button>
      </Panel>
    </>
  );
}

function Manage({ members, me }: { members: StaffMember[]; me: StaffMember }) {
  const [form, setForm] = useState({ name: "", phone: "", role: "waiter" as Role, pin: "" });
  const [reveal, setReveal] = useState<{ name: string; pin: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lock, setLock] = useState(() => String(getStaffSettings().auto_lock_minutes));
  const [dangerPin, setDangerPin] = useState("");
  const [clearLog, setClearLog] = useState(false);
  const { copied, copy } = useCopy();

  const run = async (fn: () => Promise<void> | void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const add = () =>
    run(async () => {
      const r = await createStaff({ name: form.name, role: form.role, phone: form.phone, pin: form.pin });
      setReveal({ name: r.member.name, pin: r.pin });
      setForm({ name: "", phone: "", role: "waiter", pin: "" });
    });

  const danger = () =>
    run(async () => {
      if (!(await verifyCurrentPin(dangerPin))) throw new Error("That PIN is not right.");
      turnOffStaffMode(clearLog);
    });

  const matrix = Object.keys(PERMISSIONS) as Permission[];

  return (
    <>
      {error && <Banner level="bad" title={error} />}
      {reveal && (
        <Banner level="info" title={`${reveal.name}'s PIN is ${reveal.pin}`}>
          It is shown only now. Tell them privately, and ask them to keep it to themselves.{" "}
          <button type="button" onClick={() => copy(`${reveal.name}: PIN ${reveal.pin}`)} className="underline">{copied ? "Copied" : "Copy"}</button>{" · "}
          <button type="button" onClick={() => setReveal(null)} className="underline">Close</button>
        </Banner>
      )}
      <Panel title={`Team (${members.filter((m) => m.active).length} active)`} icon={Users} description="Change a role, switch someone off when they leave, or give them a new PIN.">
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.id} className={cn("glass-flat flex flex-wrap items-center gap-3 rounded-xl p-3", !m.active && "opacity-50")}>
              <span className="glass-brand flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold">{m.name[0]}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{m.name}{m.id === me.id && <span className="ml-2 text-xs text-brand-soft">you</span>}</p>
                <p className="text-[11px] text-zinc-500">
                  {m.last_sign_in_at ? `Last in ${new Date(m.last_sign_in_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kigali" })}` : "Never signed in"}
                  {m.phone ? ` · ${m.phone}` : ""}
                </p>
              </div>
              <select className={selectCls} value={m.role} disabled={busy} aria-label={`Role of ${m.name}`} onChange={(e) => run(() => updateStaff(m.id, { role: e.target.value as Role }))}>
                {ROLES.map((r) => (<option key={r} value={r}>{ROLE_LABEL[r]}</option>))}
              </select>
              <Button size="sm" variant="outline" disabled={busy} className="gap-1.5" onClick={() => run(async () => { setReveal({ name: m.name, pin: await resetPin(m.id) }); })}>
                <KeyRound className="size-3.5" /> New PIN
              </Button>
              <Button size="sm" variant={m.active ? "ghost" : "default"} disabled={busy} onClick={() => run(() => updateStaff(m.id, { active: !m.active }))}>
                {m.active ? "Switch off" : "Switch on"}
              </Button>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Add a team member" icon={UserPlus}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted-foreground">Name
            <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sarah M." />
          </label>
          <label className="block text-sm text-muted-foreground">Role
            <select className={cn(selectCls, "mt-1.5 h-10 w-full")} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ROLES.map((r) => (<option key={r} value={r}>{ROLE_LABEL[r]}</option>))}
            </select>
          </label>
          <label className="block text-sm text-muted-foreground">Phone (optional)
            <Input className="mt-1.5" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="block text-sm text-muted-foreground">PIN (leave empty to generate one)
            <Input className="mt-1.5" type="password" inputMode="numeric" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
          </label>
        </div>
        <p className="mt-3 text-xs text-zinc-500">{ROLE_BLURB[form.role]}</p>
        <Button size="lg" className="mt-4 gap-2" disabled={busy || !form.name.trim() || (form.pin.length > 0 && form.pin.length !== 4)} onClick={add}>
          <UserPlus className="size-4" /> Add
        </Button>
      </Panel>
      <Panel title="What each role can do" icon={ShieldCheck} description="Roles are fixed for now. Pages a role cannot open are hidden from its menu, and blocked if someone types the address.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Permission</th>
                {ROLES.map((r) => (<th key={r} className="pb-2 text-center font-medium">{ROLE_LABEL[r]}</th>))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((p) => (
                <tr key={p} className="border-t border-white/10">
                  <td className="py-2"><p className="text-white">{PERMISSIONS[p].label}</p><p className="text-[11px] text-zinc-500">{PERMISSIONS[p].blurb}</p></td>
                  {ROLES.map((r) => (<td key={r} className="py-2 text-center">{ROLE_PERMISSIONS[r].includes(p) ? <Check className="mx-auto size-4 text-brand-soft" /> : <span className="text-zinc-700">-</span>}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Security" icon={KeyRound}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm text-muted-foreground">Lock the screen after (minutes without touching it)
            <Input className="mt-1.5 w-28" type="number" min="1" max="240" value={lock} onChange={(e) => setLock(e.target.value)} />
          </label>
          <Button variant="outline" onClick={() => saveStaffSettings({ auto_lock_minutes: Math.min(240, Math.max(1, Number(lock) || 15)) })}>Save</Button>
        </div>
        <div className="glass-flat mt-5 rounded-xl p-4 text-sm leading-relaxed text-zinc-300">
          <p className="mb-1 font-medium text-white">What this protects, and what it does not</p>
          Accounts live in this browser, on this computer. They stop honest mistakes and show who did what on a shared screen. They do not stop a
          determined person who can open the browser tools, and each device keeps its own list. For real protection, accounts and the log move to a
          server later, which is also where the log becomes impossible to edit.
        </div>
      </Panel>
      <Panel title="Demo and reset" icon={Trash2}>
        <div className="flex flex-wrap items-end gap-3">
          <Button variant="outline" className="gap-2" onClick={() => confirm("Replace the current staff with the demo team?") && run(seedDemoStaff)}>
            <Database className="size-4" /> Load demo staff and activity
          </Button>
        </div>
        <p className="mt-2 text-xs text-zinc-500">Demo PINs: {[...new Set(DEMO_STAFF.map((d) => `${ROLE_LABEL[d.role]} ${d.pin}`))].join(" · ")}. The recovery code for demo staff is DEMO-DEMO-DEMO.</p>
        <div className="mt-6 border-t border-white/10 pt-5">
          <p className="mb-3 text-sm font-medium text-red-300">Switch staff accounts off</p>
          <p className="mb-3 text-xs text-zinc-500">Removes every staff account, so everyone can open every page again. Type your PIN to confirm.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Input className="w-28" type="password" inputMode="numeric" placeholder="Your PIN" value={dangerPin} onChange={(e) => setDangerPin(e.target.value.replace(/\D/g, "").slice(0, 4))} />
            <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={clearLog} onChange={(e) => setClearLog(e.target.checked)} /> Also erase the activity log</label>
            <Button variant="destructive" disabled={busy || dangerPin.length !== 4} onClick={danger}>Switch off</Button>
          </div>
        </div>
      </Panel>
    </>
  );
}
