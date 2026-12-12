"use client";

import { useState, useEffect } from "react";
import { Package, Plus, Edit2, Trash2, AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { storage, type Ingredient } from "@/lib/storage";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function IngredientsPage() {
  const { t } = useI18n();

  const unitLabel = (u: string) => {
    const k = `ingredients.unit.${u}`;
    const v = t(k);
    return v === k ? u : v;
  };

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [formName, setFormName] = useState("");
  const [formUnit, setFormUnit] = useState("kg");
  const [formStock, setFormStock] = useState("");
  const [formCost, setFormCost] = useState("");
  const [formThreshold, setFormThreshold] = useState("");
  const [formTrackingType, setFormTrackingType] = useState<"recipe" | "daily" | "weekly">("recipe");
  const [formDailyUsage, setFormDailyUsage] = useState("");
  const [formWeeklyUsage, setFormWeeklyUsage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIngredients(storage.getIngredients());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const openModal = (ing?: Ingredient) => {
    if (ing) {
      setEditingId(ing.id);
      setFormName(ing.name);
      setFormUnit(ing.unit);
      setFormStock(ing.current_stock.toString());
      setFormCost(ing.cost_per_unit.toString());
      setFormThreshold(ing.reorder_threshold.toString());
      setFormTrackingType(ing.tracking_type || "recipe");
      setFormDailyUsage(ing.daily_usage?.toString() || "");
      setFormWeeklyUsage(ing.weekly_usage?.toString() || "");
    } else {
      setEditingId(null);
      setFormName("");
      setFormUnit("kg");
      setFormStock("");
      setFormCost("");
      setFormThreshold("");
      setFormTrackingType("recipe");
      setFormDailyUsage("");
      setFormWeeklyUsage("");
    }
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formName || !formStock || !formCost || !formThreshold) return;

    const ingData: Omit<Ingredient, 'id'> = {
      name: formName,
      unit: formUnit,
      current_stock: parseFloat(formStock),
      cost_per_unit: parseFloat(formCost),
      reorder_threshold: parseFloat(formThreshold),
      tracking_type: formTrackingType,
      daily_usage: formTrackingType === "daily" ? parseFloat(formDailyUsage) || undefined : undefined,
      weekly_usage: formTrackingType === "weekly" ? parseFloat(formWeeklyUsage) || undefined : undefined,
    };

    if (editingId) {
      storage.updateIngredient(editingId, ingData);
    } else {
      storage.saveIngredient(ingData);
    }

    const timer = setTimeout(() => {
      setIngredients(storage.getIngredients());
    }, 0);
    setIsModalOpen(false);
    return () => clearTimeout(timer);
  };

  const handleDelete = (id: string) => {
    if (window.confirm(t("ingredients.deleteConfirm"))) {
      storage.deleteIngredient(id);
      const timer = setTimeout(() => {
        setIngredients(storage.getIngredients());
      }, 0);
      return () => clearTimeout(timer);
    }
  };

  const getStockColor = (current: number, threshold: number) => {
    if (current <= threshold) return "text-red-400";
    if (current <= threshold * 1.5) return "text-amber-400";
    return "text-emerald-400";
  };

  const getTrackingBadge = (ing: Ingredient) => {
    if (ing.tracking_type === "recipe") {
      return <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">{t("ingredients.trackingRecipe")}</span>;
    }
    if (ing.tracking_type === "daily") {
      return <span className="text-[10px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full border border-blue-500/30 flex items-center gap-1"><Clock className="w-3 h-3" />{t("ingredients.trackingDaily").replace("{value}", String(ing.daily_usage)).replace("{unit}", unitLabel(ing.unit))}</span>;
    }
    if (ing.tracking_type === "weekly") {
      return <span className="text-[10px] bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full border border-purple-500/30 flex items-center gap-1"><Clock className="w-3 h-3" />{t("ingredients.trackingWeekly").replace("{value}", String(ing.weekly_usage)).replace("{unit}", unitLabel(ing.unit))}</span>;
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">{t("ingredients.title")}</h1>
            <p className="text-zinc-400 mt-1">{t("ingredients.subtitle")}</p>
          </div>
          <Button onClick={() => openModal()} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
            <Plus className="w-4 h-4" /> {t("ingredients.add")}
          </Button>
        </div>

        <div className="space-y-3">
          {ingredients.length === 0 ? (
            <div className="text-center text-zinc-500 py-12 bg-zinc-900/50 rounded-xl border border-zinc-800 border-dashed">
              <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>{t("ingredients.empty")}</p>
              <p className="text-sm mt-1">{t("ingredients.emptyHint")}</p>
            </div>
          ) : (
            ingredients.map((ing) => (
              <Card key={ing.id} className="bg-zinc-900 border-zinc-800">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                      ing.current_stock <= ing.reorder_threshold ? "bg-red-500/10" : "bg-zinc-800"
                    }`}>
                      <Package className={`w-6 h-6 ${
                        ing.current_stock <= ing.reorder_threshold ? "text-red-400" : "text-zinc-400"
                      }`} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white flex items-center gap-2">
                        {ing.name}
                        {ing.current_stock <= ing.reorder_threshold && (
                          <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> {t("ingredients.lowStock")}
                          </span>
                        )}
                      </h3>
                      <p className="text-sm text-zinc-500 mt-1">
                        {t("ingredients.unitLabelLine").replace("{unit}", unitLabel(ing.unit))} · {t("ingredients.costLabel")} ${ing.cost_per_unit.toFixed(2)}/{unitLabel(ing.unit)}
                      </p>
                      <div className="mt-1">
                        {getTrackingBadge(ing)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-xs text-zinc-500 mb-1">{t("ingredients.currentStock")}</p>
                      <p className={`text-xl font-bold ${getStockColor(ing.current_stock, ing.reorder_threshold)}`}>
                        {ing.current_stock} <span className="text-sm text-zinc-500 font-normal">{unitLabel(ing.unit)}</span>
                      </p>
                      <p className="text-xs text-zinc-600">{t("ingredients.minLabel").replace("{value}", String(ing.reorder_threshold))}</p>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openModal(ing)} className="text-zinc-500 hover:text-white hover:bg-zinc-800">
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(ing.id)} className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-white">{editingId ? t("ingredients.editTitle") : t("ingredients.add")}</h2>
            
            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.nameLabel")}</label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} className="bg-zinc-950 border-zinc-800 text-white" placeholder={t("ingredients.namePlaceholder")} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.unitLabel")}</label>
                <select value={formUnit} onChange={(e) => setFormUnit(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white">
                  <option value="kg">{t("ingredients.unit.kg")}</option>
                  <option value="g">{t("ingredients.unit.g")}</option>
                  <option value="liters">{t("ingredients.unit.liters")}</option>
                  <option value="ml">{t("ingredients.unit.ml")}</option>
                  <option value="pieces">{t("ingredients.unit.pieces")}</option>
                  <option value="boxes">{t("ingredients.unit.boxes")}</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.costPerUnit")}</label>
                <Input type="number" step="0.01" value={formCost} onChange={(e) => setFormCost(e.target.value)} className="bg-zinc-950 border-zinc-800 text-white" placeholder="0.00" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.stockLabel")}</label>
                <Input type="number" step="0.01" value={formStock} onChange={(e) => setFormStock(e.target.value)} className="bg-zinc-950 border-zinc-800 text-white" placeholder="0" />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.thresholdLabel")}</label>
                <Input type="number" step="0.01" value={formThreshold} onChange={(e) => setFormThreshold(e.target.value)} className="bg-zinc-950 border-zinc-800 text-white" placeholder="0" />
              </div>
            </div>

            {/* Tracking Type Section */}
            <div className="pt-4 border-t border-zinc-800">
              <label className="text-xs text-zinc-400 block mb-2">{t("ingredients.trackingMethod")}</label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tracking"
                    value="recipe"
                    checked={formTrackingType === "recipe"}
                    onChange={(e) => setFormTrackingType(e.target.value as "recipe" | "daily" | "weekly")}
                    className="text-emerald-500"
                  />
                  <div>
                    <p className="text-sm text-white">{t("ingredients.recipeBound")}</p>
                    <p className="text-xs text-zinc-500">{t("ingredients.recipeBoundDesc")}</p>
                  </div>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tracking"
                    value="daily"
                    checked={formTrackingType === "daily"}
                    onChange={(e) => setFormTrackingType(e.target.value as "recipe" | "daily" | "weekly")}
                    className="text-blue-500"
                  />
                  <div>
                    <p className="text-sm text-white">{t("ingredients.dailyUsage")}</p>
                    <p className="text-xs text-zinc-500">{t("ingredients.dailyUsageDesc")}</p>
                  </div>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tracking"
                    value="weekly"
                    checked={formTrackingType === "weekly"}
                    onChange={(e) => setFormTrackingType(e.target.value as "recipe" | "daily" | "weekly")}
                    className="text-purple-500"
                  />
                  <div>
                    <p className="text-sm text-white">{t("ingredients.weeklyUsage")}</p>
                    <p className="text-xs text-zinc-500">{t("ingredients.weeklyUsageDesc")}</p>
                  </div>
                </label>
              </div>

              {formTrackingType === "daily" && (
                <div className="mt-3">
                  <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.dailyExpected").replace("{unit}", unitLabel(formUnit))}</label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={formDailyUsage} 
                    onChange={(e) => setFormDailyUsage(e.target.value)} 
                    className="bg-zinc-950 border-zinc-800 text-white" 
                    placeholder={t("ingredients.dailyExample")}
                  />
                </div>
              )}

              {formTrackingType === "weekly" && (
                <div className="mt-3">
                  <label className="text-xs text-zinc-400 block mb-1">{t("ingredients.weeklyExpected").replace("{unit}", unitLabel(formUnit))}</label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={formWeeklyUsage} 
                    onChange={(e) => setFormWeeklyUsage(e.target.value)} 
                    className="bg-zinc-950 border-zinc-800 text-white" 
                    placeholder={t("ingredients.weeklyExample")}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1 border-zinc-700 text-zinc-300">{t("common.cancel")}</Button>
              <Button onClick={handleSave} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white">{t("common.save")}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}