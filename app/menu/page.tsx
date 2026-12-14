"use client";

import { useState, useEffect, useRef } from "react";
import { Plus, Search, Trash2, Edit2, Package, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { storage, type MenuItem, type Ingredient } from "@/lib/storage";
import { formatDateTime } from "@/lib/format";
import { statusBadgeColor } from "@/lib/availability";
import { PublicLocaleToggle } from "@/components/public-locale-toggle";
import { useI18n } from "@/lib/i18n/use-i18n";

const CATEGORY_KEY: Record<string, string> = {
  All: "menu.cat.all",
  Mains: "menu.cat.mains",
  Sides: "menu.cat.sides",
  Drinks: "menu.cat.drinks",
  Desserts: "menu.cat.desserts",
  Starters: "menu.cat.starters",
};

const catKey = (c: string) => CATEGORY_KEY[c] ?? c;

function useDelayedCountdown(
  status: string,
  prepMinutes: number | undefined,
  lastChange: string | undefined,
  onExpire?: () => void
) {
  const { t } = useI18n();
  const [timeLeft, setTimeLeft] = useState("");
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredRef.current = false;
    if (status !== "delayed" || !prepMinutes || !lastChange) {
      const t2 = setTimeout(() => setTimeLeft(""), 0);
      return () => clearTimeout(t2);
    }
    const targetTime = new Date(lastChange).getTime() + prepMinutes * 60000;
    const update = () => {
      const leftMs = Math.max(0, targetTime - Date.now());
      if (leftMs <= 0) {
        setTimeLeft(t("menu.countdownReady"));
        if (!expiredRef.current) {
          expiredRef.current = true;
          setTimeout(() => onExpireRef.current?.(), 0);
        }
      } else {
        const m = Math.floor(leftMs / 60000);
        const s = Math.floor((leftMs % 60000) / 1000);
        setTimeLeft(`${m}:${s.toString().padStart(2, "0")}`);
      }
    };
    const initialTimer = setTimeout(update, 0);
    const interval = setInterval(update, 1000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [status, prepMinutes, lastChange]);

  return timeLeft;
}

interface ExtendedMenuItem extends MenuItem {
  status: "available" | "delayed" | "unavailable";
}

function DelayInput({
  value,
  onCommit,
}: {
  value?: number;
  onCommit: (minutes: number) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(value != null ? value.toString() : "");

  useEffect(() => {
    const timer = setTimeout(() => setDraft(value != null ? value.toString() : ""), 0);
    return () => clearTimeout(timer);
  }, [value]);

  const commit = () => {
    const minutes = parseInt(draft, 10);
    if (!isNaN(minutes) && minutes > 0) {
      if (minutes !== value) onCommit(minutes);
    } else {
      setDraft(value != null ? value.toString() : "");
    }
  };

  return (
    <input
      type="number"
      min="1"
      placeholder={t("menu.minPlaceholder")}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="w-16 text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-center text-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-500 placeholder-zinc-600"
    />
  );
}

function MenuItemCard({
  item,
  onEdit,
  onDelete,
  onUpdateStatus,
}: {
  item: ExtendedMenuItem;
  onEdit: (item: ExtendedMenuItem) => void;
  onDelete: (id: number) => void;
  onUpdateStatus: (
    id: number,
    status: "available" | "delayed" | "unavailable",
    prepTime?: number
  ) => void;
}) {
  const { t, locale } = useI18n();

  const handleExpire = () => onUpdateStatus(item.id, "available", undefined);
  const countdown = useDelayedCountdown(
    item.status,
    item.prep_time_minutes,
    item.last_status_change,
    handleExpire
  );

  const isReadyFlash = item.status === "delayed" && countdown === t("menu.countdownReady");

  const displayDesc =
    locale === "ar"
      ? item.description_ar || item.description
      : item.description || item.description_ar;

  return (
    <Card className="bg-zinc-900 border-zinc-800 transition-colors group">
      <CardContent className="p-4 flex items-start justify-between">
        <div className="flex gap-4">
          <div
            className={`w-16 h-16 rounded-lg flex items-center justify-center text-3xl flex-shrink-0 ${
              item.status === "unavailable" ? "bg-zinc-800 opacity-50" : "bg-zinc-800"
            }`}
          >
            {item.image}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-white group-hover:text-emerald-400 transition-colors">
              {item.name}
            </h3>
            {displayDesc && (
              <p className="text-sm text-zinc-400 mt-1 line-clamp-2 max-w-[300px]">{displayDesc}</p>
            )}
            <p className="text-sm text-zinc-500 mt-1">{t(catKey(item.category))}</p>
            <p className="text-lg font-bold text-emerald-400 mt-2">
              ${item.price.toFixed(2)}
            </p>
            {item.status === "delayed" && (
              <p
                className={`text-xs mt-1 flex items-center gap-1 font-mono font-bold ${
                  isReadyFlash
                    ? "text-emerald-400"
                    : "text-amber-400 animate-pulse"
                }`}
              >
                {isReadyFlash ? t("menu.readyFlash") : `⏱️ ${countdown || t("menu.countdownCalculating")}`}
              </p>
            )}
            {item.recipe && item.recipe.length > 0 && (
              <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                <Package className="w-3 h-3" /> {t("menu.recipeMapped").replace("{count}", String(item.recipe.length))}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(item)}
              className="text-zinc-500 hover:text-white hover:bg-zinc-800 h-8 w-8"
            >
              <Edit2 className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(item.id)}
              className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10 h-8 w-8"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-col items-end gap-1">
            <select
              value={item.status ?? "available"}
              onChange={(e) => {
                const newStatus = e.target.value as "available" | "delayed" | "unavailable";
                const prepTime =
                  newStatus === "delayed" ? item.prep_time_minutes || 30 : undefined;
                onUpdateStatus(item.id, newStatus, prepTime);
              }}
              className={`text-xs font-semibold border rounded-full px-3 py-1 cursor-pointer outline-none ${statusBadgeColor(
                item.status ?? "available"
              )}`}
            >
              <option value="available">{t("menu.statusAvailable")}</option>
              <option value="delayed">{t("menu.statusDelayed")}</option>
              <option value="unavailable">{t("menu.status86")}</option>
            </select>
            {(item.status ?? "available") === "delayed" && (
              <div className="flex items-center gap-1">
                <DelayInput
                  value={item.prep_time_minutes}
                  onCommit={(minutes) => onUpdateStatus(item.id, "delayed", minutes)}
                />
                <span className="text-[10px] text-zinc-500">{t("menu.minSuffix")}</span>
              </div>
            )}
            {item.status === "unavailable" && item.last_status_change && (
              <p className="text-[10px] text-zinc-500 text-right leading-tight">
                {t("menu.soldOut")}
                <br />
                {formatDateTime(item.last_status_change)}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MenuManagement() {
  const { t } = useI18n();

  const [menuItems, setMenuItems] = useState<ExtendedMenuItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExtendedMenuItem | null>(null);

  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("Mains");
  const [formPrice, setFormPrice] = useState("");
  const [formImage, setFormImage] = useState("🍔");
  const [formDescription, setFormDescription] = useState("");
  const [formDescriptionAr, setFormDescriptionAr] = useState("");

  const [trackInventory, setTrackInventory] = useState(false);
  const [recipe, setRecipe] = useState<{ ingredient_id: string; quantity: number }[]>([]);
  const [selectedIngId, setSelectedIngId] = useState("");
  const [selectedIngQty, setSelectedIngQty] = useState("");

  const categories = ["All", "Mains", "Sides", "Drinks", "Desserts", "Starters"];

  useEffect(() => {
    const timer = setTimeout(() => {
      const items = storage.getMenuItems().map((item) => ({
        ...item,
        status: item.status ?? "available",
      }));
      setMenuItems(items);
      setIngredients(storage.getIngredients());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const filteredItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === "All" || item.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const openModal = (item?: ExtendedMenuItem) => {
    if (item) {
      setEditingItem(item);
      setFormName(item.name);
      setFormCategory(item.category);
      setFormPrice(item.price.toString());
      setFormImage(item.image);
      setFormDescription(item.description ?? "");
      setFormDescriptionAr(item.description_ar ?? "");
      const hasRecipe = !!(item.recipe && item.recipe.length > 0);
      setTrackInventory(hasRecipe);
      setRecipe(hasRecipe ? item.recipe! : []);
    } else {
      setEditingItem(null);
      setFormName("");
      setFormCategory("Mains");
      setFormPrice("");
      setFormImage("🍔");
      setFormDescription("");
      setFormDescriptionAr("");
      setTrackInventory(false);
      setRecipe([]);
    }
    setSelectedIngId("");
    setSelectedIngQty("");
    setIsModalOpen(true);
  };

  const addRecipeItem = () => {
    if (!selectedIngId || !selectedIngQty) return;
    const qty = parseFloat(selectedIngQty);
    if (isNaN(qty) || qty <= 0) return;
    if (recipe.some((r) => r.ingredient_id === selectedIngId)) {
      alert(t("menu.ingredientAlreadyAdded"));
      return;
    }
    setRecipe([...recipe, { ingredient_id: selectedIngId, quantity: qty }]);
    setSelectedIngId("");
    setSelectedIngQty("");
  };

  const removeRecipeItem = (ingId: string) => {
    setRecipe(recipe.filter((r) => r.ingredient_id !== ingId));
  };

  const updateStatus = (
    id: number,
    status: "available" | "delayed" | "unavailable",
    prepTime?: number
  ) => {
    storage.setMenuItemStatus(id, status, {
      channel: "manager",
      prep_time_minutes: prepTime,
    });
    setMenuItems(
      menuItems.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              prep_time_minutes: status === "delayed" ? prepTime : undefined,
              last_status_change: new Date().toISOString(),
            }
          : item
      )
    );
  };

  const handleSave = () => {
    if (!formName || !formPrice) return;
    const itemData = {
      name: formName,
      category: formCategory,
      price: parseFloat(formPrice),
      image: formImage,
      description: formDescription.trim() || undefined,
      description_ar: formDescriptionAr.trim() || undefined,
      recipe: trackInventory ? recipe : undefined,
    };
    if (editingItem) {
      storage.updateMenuItem(editingItem.id, itemData);
    } else {
      storage.saveMenuItem(itemData);
    }
    const updated = storage
      .getMenuItems()
      .map((item) => ({ ...item, status: item.status ?? "available" }));
    setMenuItems(updated);
    setIsModalOpen(false);
  };

  const handleDelete = (id: number) => {
    if (window.confirm(t("menu.deleteConfirm"))) {
      storage.deleteMenuItem(id);
      setMenuItems(menuItems.filter((item) => item.id !== id));
    }
  };

  const getIngName = (id: string) => ingredients.find((i) => i.id === id)?.name || t("menu.unknownIngredient");
  const getIngUnit = (id: string) => ingredients.find((i) => i.id === id)?.unit || "unit";

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">{t("menu.title")}</h1>
            <p className="text-zinc-400 mt-1">
              {t("menu.subtitle")}
            </p>
          </div>
          <Button
            onClick={() => openModal()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
          >
            <Plus className="w-4 h-4" /> {t("menu.addNewItem")}
          </Button>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <Input
              placeholder={t("menu.searchPlaceholder")}
              className="pl-10 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500 focus-visible:ring-emerald-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {categories.map((category) => (
              <Button
                key={category}
                variant="outline"
                onClick={() => setActiveCategory(category)}
                className={`${
                  activeCategory === category
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                {t(catKey(category))}
              </Button>
            ))}
          </div>
        </div>

        {/* Menu Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <MenuItemCard
              key={item.id}
              item={item}
              onEdit={openModal}
              onDelete={handleDelete}
              onUpdateStatus={updateStatus}
            />
          ))}
        </div>
        {filteredItems.length === 0 && (
          <div className="text-center py-12 text-zinc-500">
            {t("menu.noResults")}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-white">
              {editingItem ? t("menu.editItem") : t("menu.addNewItem")}
            </h2>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("menu.nameLabel")}</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white"
                placeholder={t("menu.namePlaceholder")}
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("menu.descriptionLabel")}</label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
                placeholder="e.g., Served with rice & chips, mildly spicy..."
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("menu.descriptionArLabel")}</label>
              <textarea
                value={formDescriptionAr}
                onChange={(e) => setFormDescriptionAr(e.target.value)}
                rows={2}
                dir="rtl"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
                placeholder="مثال: يُقدَّم مع الأرز والبطاطس، حار قليلاً..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("menu.categoryLabel")}</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white"
                >
                  {categories
                    .filter((c) => c !== "All")
                    .map((c) => (
                      <option key={c} value={c}>
                        {t(catKey(c))}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">{t("menu.priceLabel")}</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  className="bg-zinc-950 border-zinc-800 text-white"
                  placeholder="0.00"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">{t("menu.iconLabel")}</label>
              <Input
                value={formImage}
                onChange={(e) => setFormImage(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white text-center text-2xl"
                placeholder="🍔"
              />
            </div>

            {/* Recipe Mapping */}
            <div className="pt-4 border-t border-zinc-800">
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium text-white flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-400" />
                  {t("menu.trackInventory")}
                </label>
                <button
                  onClick={() => setTrackInventory(!trackInventory)}
                  className={`w-10 h-6 rounded-full transition-colors relative ${
                    trackInventory ? "bg-emerald-600" : "bg-zinc-700"
                  }`}
                >
                  <div
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                      trackInventory ? "left-5" : "left-1"
                    }`}
                  />
                </button>
              </div>
              {trackInventory && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <select
                      value={selectedIngId}
                      onChange={(e) => setSelectedIngId(e.target.value)}
                      className="flex-1 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="">{t("menu.selectIngredient")}</option>
                      {ingredients
                        .filter((ing) => !recipe.some((r) => r.ingredient_id === ing.id))
                        .map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name} ({ing.unit})
                          </option>
                        ))}
                    </select>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder={t("menu.qtyPlaceholder")}
                      value={selectedIngQty}
                      onChange={(e) => setSelectedIngQty(e.target.value)}
                      className="w-24 bg-zinc-950 border-zinc-800 text-white"
                    />
                    <Button
                      onClick={addRecipeItem}
                      size="icon"
                      className="bg-emerald-600 hover:bg-emerald-700"
                      disabled={!selectedIngId || !selectedIngQty}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  {recipe.length > 0 ? (
                    <div className="bg-zinc-950 rounded-lg border border-zinc-800 p-3 space-y-2 max-h-40 overflow-y-auto">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs text-zinc-500">
                          {t("menu.recipeHeader").replace("{count}", String(recipe.length))}
                        </p>
                        <p className="text-[10px] text-emerald-400">{t("menu.canAddMore")}</p>
                      </div>
                      {recipe.map((r, idx) => (
                        <div key={idx} className="flex items-center justify-between text-sm">
                          <span className="text-zinc-300">
                            {getIngName(r.ingredient_id)}:{" "}
                            <span className="text-white font-medium">
                              {r.quantity} {getIngUnit(r.ingredient_id)}
                            </span>
                          </span>
                          <button
                            onClick={() => removeRecipeItem(r.ingredient_id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 italic">
                      {t("menu.noIngredients")}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4 border-t border-zinc-800">
              <Button
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 border-zinc-700 text-zinc-300"
              >
                {t("menu.cancel")}
              </Button>
              <Button
                onClick={handleSave}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {t("menu.save")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}