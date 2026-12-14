"use client";

import { useState } from "react";
import {
  Building2, MapPin, Phone, Plus, Edit2, Trash2, CheckCircle2, Clock, RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader, PageShell } from "@/components/page-header";
import { useMounted } from "@/lib/use-mounted";
import { useBranch } from "@/lib/branches/use-branch";
import { useI18n } from "@/lib/i18n/use-i18n";
import { cn } from "@/lib/utils";
import type { Branch } from "@/lib/branches/types";

export default function BranchesPage() {
  const mounted = useMounted();
  const { t } = useI18n();
  if (!mounted) {
    return (
      <>
        <PageHeader icon={Building2} title={t("branches.title")} description={t("branches.subtitle")} />
        <PageShell><div className="glass-flat h-64 animate-pulse rounded-2xl" /></PageShell>
      </>
    );
  }
  return <BranchesBody />;
}

function BranchesBody() {
  const { t } = useI18n();
  const { branches, activeBranch, switchBranch, create, update, remove } = useBranch();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [timezone, setTimezone] = useState("Africa/Kigali");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setAddress("");
    setPhone("");
    setTimezone("Africa/Kigali");
    setModalOpen(true);
  };

  const openEdit = (b: Branch) => {
    setEditing(b);
    setName(b.name);
    setAddress(b.address ?? "");
    setPhone(b.phone ?? "");
    setTimezone(b.timezone);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (editing) {
      update(editing.id, { name, address, phone, timezone });
    } else {
      create({ name, address, phone, timezone });
    }
    setModalOpen(false);
  };

  const handleDelete = (b: Branch) => {
    if (branches.filter((x) => x.isActive).length <= 1) {
      alert(t("branches.cantDeleteLast"));
      return;
    }
    if (confirm(t("branches.confirmDelete").replace("{name}", b.name))) {
      remove(b.id);
    }
  };

  const activeBranches = branches.filter((b) => b.isActive);
  const inactiveBranches = branches.filter((b) => !b.isActive);

  return (
    <>
      <PageHeader
        icon={Building2}
        title={t("branches.title")}
        description={t("branches.subtitle")}
        actions={
          <Button onClick={openCreate} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
            <Plus className="size-4" /> {t("branches.add")}
          </Button>
        }
      />
      <PageShell className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeBranches.map((b) => {
            const isActive = b.id === activeBranch?.id;
            return (
              <Card
                key={b.id}
                className={cn(
                  "bg-zinc-900 border-2 transition-colors",
                  isActive ? "border-emerald-500/50" : "border-zinc-800 hover:border-zinc-700"
                )}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                        isActive ? "bg-emerald-500/20" : "bg-white/5"
                      )}>
                        <Building2 className={cn("size-4", isActive ? "text-emerald-400" : "text-zinc-400")} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-white truncate">{b.name}</h3>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                            <CheckCircle2 className="size-3" /> {t("branches.activeNow")}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(b)}
                        className="text-zinc-500 hover:text-white hover:bg-zinc-800 h-8 w-8"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(b)}
                        className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10 h-8 w-8"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-zinc-400">
                    {b.address && (
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 size-3 shrink-0" />
                        <span className="line-clamp-2">{b.address}</span>
                      </p>
                    )}
                    {b.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="size-3 shrink-0" />
                        <span>{b.phone}</span>
                      </p>
                    )}
                    <p className="flex items-center gap-1.5">
                      <Clock className="size-3 shrink-0" />
                      <span>{b.timezone}</span>
                    </p>
                  </div>

                  {!isActive && (
                    <Button
                      onClick={() => switchBranch(b.id)}
                      variant="outline"
                      size="sm"
                      className="w-full border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
                    >
                      {t("branches.switchTo")}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {inactiveBranches.length > 0 && (
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              {t("branches.inactive")}
            </p>
            <div className="space-y-2">
              {inactiveBranches.map((b) => (
                <Card key={b.id} className="bg-zinc-900/50 border-zinc-800 opacity-70">
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Building2 className="size-4 text-zinc-500 shrink-0" />
                      <span className="text-sm text-zinc-400 line-through truncate">{b.name}</span>
                    </div>
                    <Button
                      onClick={() => update(b.id, { isActive: true })}
                      variant="ghost"
                      size="sm"
                      className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 gap-1.5 shrink-0"
                    >
                      <RotateCcw className="size-3.5" />
                      {t("branches.restore")}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </PageShell>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-xl font-bold text-white">
              {editing ? t("branches.editTitle") : t("branches.addTitle")}
            </h2>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("branches.nameLabel")} *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white"
                placeholder={t("branches.namePlaceholder")}
                autoFocus
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("branches.addressLabel")}</label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white"
                placeholder={t("branches.addressPlaceholder")}
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("branches.phoneLabel")}</label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white"
                placeholder="+250..."
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("branches.timezoneLabel")}</label>
              <Input
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white"
                placeholder="Africa/Kigali"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="flex-1 border-zinc-700 text-zinc-300"
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleSave}
                disabled={!name.trim()}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {editing ? t("common.save") : t("branches.add")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}