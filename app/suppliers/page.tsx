"use client";

import { useState } from "react";
import { Plus, Trash2, ArrowLeft, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { storage, type Supplier } from "@/lib/storage";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function SuppliersPage() {
  const { t } = useI18n();

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    if (typeof window !== "undefined") return storage.getSuppliers();
    return [];
  });

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");

  const handleAdd = () => {
    if (!name.trim()) return;
    const newSupplier = storage.saveSupplier({ name, contact, email });
    setSuppliers([...suppliers, newSupplier]);
    setName("");
    setContact("");
    setEmail("");
  };

  const handleDelete = (id: string) => {
    const updated = suppliers.filter((s) => s.id !== id);
    localStorage.setItem("suppliers", JSON.stringify(updated));
    setSuppliers(updated);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">{t("suppliers.title")}</h1>
        </div>

        <Card className="bg-zinc-900 border-zinc-800 mb-6">
          <CardContent className="p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-400" />
              {t("suppliers.addNew")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("suppliers.companyName")}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder={t("suppliers.companyPlaceholder")}
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("suppliers.contactLabel")}</label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder={t("suppliers.contactPlaceholder")}
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("suppliers.emailLabel")}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder={t("suppliers.emailPlaceholder")}
                />
              </div>
            </div>
            <Button onClick={handleAdd} disabled={!name.trim()} className="bg-emerald-600 hover:bg-emerald-700">
              {t("suppliers.addButton")}
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {suppliers.map((supplier) => (
            <Card key={supplier.id} className="bg-zinc-900 border-zinc-800">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center">
                    <Store className="w-5 h-5 text-zinc-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{supplier.name}</h3>
                    <p className="text-sm text-zinc-400">
                      {supplier.contact && `${supplier.contact} `}
                      {supplier.email && `• ${supplier.email}`}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(supplier.id)}
                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
          {suppliers.length === 0 && (
            <div className="text-center text-zinc-500 py-12">
              <Store className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>{t("suppliers.empty")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}