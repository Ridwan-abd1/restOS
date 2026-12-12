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
import { useI18n } from "@/lib/i18n/use-i18n";

const selectCls = "glass-input h-9 rounded-lg px-2 text-sm [&>option]:bg-popover [&>option]:text-foreground";

export default function StaffPage() {
  const mounted = useMounted();
  const { t } = useI18n();
  if (!mounted) {
    return (
      <>
        <PageHeader icon={Users} title={t("staff.title")} description={t("staff.subtitle")} />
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
      } catch { /* clipboard blocked */ }
    },
  };
}

function StaffBody() {
  const { t } = useI18n();
  const { modeOn, current, members } = useStaff();
  const [recovery, setRecovery] = useState<string | null>(null);
  return (
    <>
      <PageHeader icon={Users} title={t("staff.title")} description={t("staff.subtitle")} />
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
  const { t } = useI18n();
  return (
    <Panel title={t("staff.recoveryTitle")} icon={KeyRound} description={t("staff.recoveryDescription")}>
      <p className="glass-brand rounded-xl p-5 text-center text-3xl font-bold tracking-[0.2em]">{code}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => copy(code)} className="gap-2">
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? t("staff.copied") : t("staff.copy")}
        </Button>
        <Button size="lg" onClick={onDone}>{t("staff.savedIt")}</Button>
      </div>
    </Panel>
  );
}

function Setup({ onCreated }: { onCreated: (code: string) => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setError(null);
    if (pin !== again) return setError(t("staff.pinsDifferent"));
    setBusy(true);
    try {
      const r = await setupOwner(name, pin);
      onCreated(r.recoveryCode);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("staff.somethingWrong"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Banner level="info" title={t("staff.setupBannerTitle")}>
        {t("staff.setupBannerDesc")}
      </Banner>
      <Panel title={t("staff.createOwner")} icon={ShieldCheck} description={t("staff.createOwnerDesc")}>
        <div className="grid max-w-md gap-4">
          <label className="block text-sm text-muted-foreground">{t("staff.yourName")}
            <Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("staff.namePlaceholder")} />
          </label>
          <label className="block text-sm text-muted-foreground">{t("staff.choosePin")}
            <Input className="mt-1.5" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} />
          </label>
          <label className="block text-sm text-muted-foreground">{t("staff.typeAgain")}
            <Input className="mt-1.5" type="password" inputMode="numeric" value={again} onChange={(e) => setAgain(e.target.value.replace(/\D/g, "").slice(0, 4))} />
          </label>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button size="lg" disabled={busy || !name.trim() || pin.length !== 4} onClick={go} className="gap-2">
            <ShieldCheck className="size-4" /> {t("staff.switchOn")}
          </Button>
        </div>
      </Panel>
      <Panel title={t("staff.tryingIt")} icon={Database} description={t("staff.tryingItDesc")}>
        <Button variant="outline" onClick={() => seedDemoStaff()} className="gap-2">
          <Database className="size-4" /> {t("staff.loadDemoStaff")}
        </Button>
      </Panel>
    </>
  );
}

function Manage({ members, me }: { members: StaffMember[]; me: StaffMember }) {
  const { t } = useI18n();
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
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : t("staff.somethingWrong")); } finally { setBusy(false); }
  };
  const add = () => run(async () => {
    const r = await createStaff({ name: form.name, role: form.role, phone: form.phone, pin: form.pin });
    setReveal({ name: r.member.name, pin: r.pin });
    setForm({ name: "", phone: "", role: "waiter", pin: "" });
  });
  const danger = () => run(async () => {
    if (!(await verifyCurrentPin(dangerPin))) throw new Error(t("staff.pinNotRight"));
    turnOffStaffMode(clearLog);
  });
  const matrix = Object.keys(PERMISSIONS) as Permission[];
  return (
    <>
      {error && <Banner level="bad" title={error} />}
      {reveal && (
        <Banner
          level="info"
          title={t("staff.pinRevealTitle").replace("{name}", reveal.name).replace("{pin}", reveal.pin)}
        >
          {t("staff.pinShownOnce")}{" "}
          <button type="button" onClick={() => copy(`${reveal.name}: PIN ${reveal.pin}`)} className="underline">{copied ? t("staff.copied") : t("staff.copy")}</button>{" · "}
          <button type="button" onClick={() => setReveal(null)} className="underline">{t("staff.close")}</button>
        </Banner>
      )}
      <Panel title={`${t("staff.teamActive")} (${members.filter((m) => m.active).length})`} icon={Users} description={t("staff.teamDesc")}>
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.id} className={cn("glass-flat flex flex-wrap items-center gap-3 rounded-xl p-3", !m.active && "opacity-50")}>
              <span className="glass-brand flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold">{m.name[0]}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{m.name}{m.id === me.id && <span className="ml-2 text-xs text-brand-soft">{t("staff.you")}</span>}</p>
                <p className="text-[11px] text-zinc-500">
                  {m.last_sign_in_at ? `${t("staff.lastIn")} ${new Date(m.last_sign_in_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kigali" })}` : t("staff.neverSignedIn")}
                  {m.phone ? ` · ${m.phone}` : ""}
                </p>
              </div>
              <select className={selectCls} value={m.role} disabled={busy} aria-label={t("staff.roleAria").replace("{name}", m.name)} onChange={(e) => run(() => updateStaff(m.id, { role: e.target.value as Role }))}>
                {ROLES.map((r) => (<option key={r} value={r}>{ROLE_LABEL[r]}</option>))}
              </select>
              <Button size="sm" variant="outline" disabled={busy} className="gap-1.5" onClick={() => run(async () => { setReveal({ name: m.name, pin: await resetPin(m.id) }); })}>
                <KeyRound className="size-3.5" /> {t("staff.newPin")}
              </Button>
              <Button size="sm" variant={m.active ? "ghost" : "default"} disabled={busy} onClick={() => run(() => updateStaff(m.id, { active: !m.active }))}>
                {m.active ? t("staff.switchOff") : t("staff.switchOnBtn")}
              </Button>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title={t("staff.addMember")} icon={UserPlus}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted-foreground">{t("staff.name")}
            <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("staff.namePlaceholderShort")} />
          </label>
          <label className="block text-sm text-muted-foreground">{t("staff.role")}
            <select className={cn(selectCls, "mt-1.5 h-10 w-full")} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ROLES.map((r) => (<option key={r} value={r}>{ROLE_LABEL[r]}</option>))}
            </select>
          </label>
          <label className="block text-sm text-muted-foreground">{t("staff.phoneOptional")}
            <Input className="mt-1.5" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="block text-sm text-muted-foreground">{t("staff.pinGenerate")}
            <Input className="mt-1.5" type="password" inputMode="numeric" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
          </label>
        </div>
        <p className="mt-3 text-xs text-zinc-500">{ROLE_BLURB[form.role]}</p>
        <Button size="lg" className="mt-4 gap-2" disabled={busy || !form.name.trim() || (form.pin.length > 0 && form.pin.length !== 4)} onClick={add}>
          <UserPlus className="size-4" /> {t("staff.add")}
        </Button>
      </Panel>
      <Panel title={t("staff.rolePermissions")} icon={ShieldCheck} description={t("staff.rolePermissionsDesc")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">{t("staff.permission")}</th>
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
      <Panel title={t("staff.security")} icon={KeyRound}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm text-muted-foreground">{t("staff.lockScreen")}
            <Input className="mt-1.5 w-28" type="number" min="1" max="240" value={lock} onChange={(e) => setLock(e.target.value)} />
          </label>
          <Button variant="outline" onClick={() => saveStaffSettings({ auto_lock_minutes: Math.min(240, Math.max(1, Number(lock) || 15)) })}>{t("staff.save")}</Button>
        </div>
        <div className="glass-flat mt-5 rounded-xl p-4 text-sm leading-relaxed text-zinc-300">
          <p className="mb-1 font-medium text-white">{t("staff.securityNote")}</p>
        </div>
      </Panel>
      <Panel title={t("staff.demoAndReset")} icon={Trash2}>
        <div className="flex flex-wrap items-end gap-3">
          <Button variant="outline" className="gap-2" onClick={() => confirm(t("staff.replaceDemo")) && run(seedDemoStaff)}>
            <Database className="size-4" /> {t("staff.loadDemoStaff")}
          </Button>
        </div>
        <p className="mt-2 text-xs text-zinc-500">{t("staff.demoPins")} {[...new Set(DEMO_STAFF.map((d) => `${ROLE_LABEL[d.role]} ${d.pin}`))].join(" · ")}. {t("staff.recoveryDemo")}</p>
        <div className="mt-6 border-t border-white/10 pt-5">
          <p className="mb-3 text-sm font-medium text-red-300">{t("staff.switchOffTitle")}</p>
          <p className="mb-3 text-xs text-zinc-500">{t("staff.switchOffDesc")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Input className="w-28" type="password" inputMode="numeric" placeholder={t("staff.yourPin")} value={dangerPin} onChange={(e) => setDangerPin(e.target.value.replace(/\D/g, "").slice(0, 4))} />
            <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={clearLog} onChange={(e) => setClearLog(e.target.checked)} /> {t("staff.eraseLog")}</label>
            <Button variant="destructive" disabled={busy || dangerPin.length !== 4} onClick={danger}>{t("staff.switchOff")}</Button>
          </div>
        </div>
      </Panel>
    </>
  );
}