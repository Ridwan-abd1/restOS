"use client";

import { useState } from "react";
import { Plus, Trash2, Save, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { storage, type Ingredient, type Supplier } from "@/lib/storage";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/use-i18n";

interface PurchaseItem {
  ingredient_id: string;
  ingredient_name: string;
  quantity: number;
  unit: string;
  cost_per_unit: number;
  total_cost: number;
}

export default function PurchaseEntry() {
  const { t } = useI18n();

  const unitLabel = (u: string) => {
    const k = `ingredients.unit.${u}`;
    const v = t(k);
    return v === k ? u : v;
  };

  const [suppliers] = useState<Supplier[]>(() => {
    if (typeof window !== "undefined") {
      return storage.getSuppliers();
    }
    return [];
  });

  const [ingredients] = useState<Ingredient[]>(() => {
    if (typeof window !== "undefined") {
      return storage.getIngredients();
    }
    return [];
  });

  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItem[]>([
    // Start with 5 empty rows for bulk entry
    { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
    { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
    { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
    { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
    { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
  ]);
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "pending">("paid");

  const addItem = () => {
    setPurchaseItems([
      ...purchaseItems,
      { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
    ]);
  };

  const addMultipleItems = (count: number) => {
    const newItems = Array(count).fill(null).map(() => ({
      ingredient_id: "",
      ingredient_name: "",
      quantity: 0,
      unit: "kg",
      cost_per_unit: 0,
      total_cost: 0,
    }));
    setPurchaseItems([...purchaseItems, ...newItems]);
  };

  const updateItem = (index: number, field: keyof PurchaseItem, value: string | number) => {
    const updated = [...purchaseItems];
    updated[index] = { ...updated[index], [field]: value };

    if (field === "ingredient_id" && typeof value === "string" && value) {
      const ingredient = ingredients.find((i) => i.id === value);
      if (ingredient) {
        updated[index].ingredient_name = ingredient.name;
        updated[index].unit = ingredient.unit;
      }
    }

    updated[index].total_cost = updated[index].quantity * updated[index].cost_per_unit;
    setPurchaseItems(updated);
  };

  const removeItem = (index: number) => {
    setPurchaseItems(purchaseItems.filter((_, i) => i !== index));
  };

  const totalCost = purchaseItems.reduce((sum, item) => sum + item.total_cost, 0);

  const handleSubmit = () => {
    if (!selectedSupplier) {
      alert(t("purchases.alertNoSupplier"));
      return;
    }

    const filledItems = purchaseItems.filter((item) => item.ingredient_id && item.quantity > 0);
    
    if (filledItems.length === 0) {
      alert(t("purchases.alertNoItems"));
      return;
    }

    const supplier = suppliers.find((s) => s.id === selectedSupplier);
    if (!supplier) return;

    const purchase = storage.savePurchase({
      supplier_id: selectedSupplier,
      supplier_name: supplier.name,
      items: filledItems,
      total_cost: totalCost,
      payment_status: paymentStatus,
      purchase_date: new Date().toISOString(),
    });

    alert(t("purchases.alertSuccess")
      .replace("{count}", String(filledItems.length))
      .replace("{total}", totalCost.toFixed(2)));

    // Reset form but keep supplier selected
    setPurchaseItems([
      { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
      { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
      { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
      { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
      { ingredient_id: "", ingredient_name: "", quantity: 0, unit: "kg", cost_per_unit: 0, total_cost: 0 },
    ]);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">{t("purchases.title")}</h1>
        </div>

        <Card className="bg-zinc-900 border-zinc-800 mb-6">
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-zinc-300 mb-2 block text-sm font-medium">{t("purchases.supplierLabel")}</label>
                <select
                  value={selectedSupplier}
                  onChange={(e) => setSelectedSupplier(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">{t("purchases.selectSupplier")}</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-zinc-300 mb-2 block text-sm font-medium">{t("purchases.paymentStatus")}</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as "paid" | "pending")}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="paid">{t("common.paid")}</option>
                  <option value="pending">{t("common.pending")}</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900 border-zinc-800 mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">{t("purchases.purchaseItems")}</h2>
              <div className="flex gap-2">
                <Button onClick={() => addMultipleItems(5)} variant="outline" size="sm">
                  <Plus className="w-4 h-4 mr-1" />
                  {t("purchases.addFiveRows")}
                </Button>
                <Button onClick={addItem} className="bg-emerald-600 hover:bg-emerald-700">
                  <Plus className="w-4 h-4 mr-2" />
                  {t("purchases.addOneRow")}
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {purchaseItems.map((item, index) => (
                <Card key={index} className="bg-zinc-950 border-zinc-800">
                  <CardContent className="p-4">
                    <div className="grid grid-cols-12 gap-3 items-end">
                      <div className="col-span-4">
                        <label className="text-xs text-zinc-400 block mb-1">{t("purchases.ingredientLabel")}</label>
                        <select
                          value={item.ingredient_id}
                          onChange={(e) => updateItem(index, "ingredient_id", e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="">{t("purchases.selectIngredient")}</option>
                          {ingredients.map((ing) => (
                            <option key={ing.id} value={ing.id}>
                              {ing.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-2">
                        <label className="text-xs text-zinc-400 block mb-1">{t("purchases.quantityLabel")}</label>
                        <input
                          type="number"
                          value={item.quantity || ""}
                          onChange={(e) => updateItem(index, "quantity", parseFloat(e.target.value) || 0)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          placeholder="0"
                        />
                      </div>

                      <div className="col-span-2">
                        <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.unitLabel")}</label>
                        <input
                          value={unitLabel(item.unit)}
                          readOnly
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-500"
                        />
                      </div>

                      <div className="col-span-2">
                        <label className="text-xs text-zinc-400 block mb-1">{t("purchases.costPerUnitLabel")}</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.cost_per_unit || ""}
                          onChange={(e) => updateItem(index, "cost_per_unit", parseFloat(e.target.value) || 0)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          placeholder="0.00"
                        />
                      </div>

                      <div className="col-span-1">
                        <label className="text-xs text-zinc-400 block mb-1">{t("common.total")}</label>
                        <div className="text-lg font-bold text-emerald-400">
                          ${item.total_cost.toFixed(2)}
                        </div>
                      </div>

                      <div className="col-span-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItem(index)}
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-6 pt-6 border-t border-zinc-800 flex items-center justify-between">
              <div className="text-2xl font-bold">
                {t("common.total")}: <span className="text-emerald-400">${totalCost.toFixed(2)}</span>
              </div>
              <div className="flex gap-3">
                <Link href="/purchases/history">
                  <Button variant="outline">{t("purchases.viewHistory")}</Button>
                </Link>
                <Button
                  onClick={handleSubmit}
                  disabled={!selectedSupplier || purchaseItems.filter(i => i.ingredient_id && i.quantity > 0).length === 0}
                  className="bg-emerald-600 hover:bg-emerald-700 h-12 px-8"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {t("purchases.savePurchase")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}