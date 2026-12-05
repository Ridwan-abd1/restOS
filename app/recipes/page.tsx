"use client";

import { useState, useEffect } from "react";
import { Package, Plus, X, Save, ArrowLeft, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { storage, type MenuItem, type Ingredient } from "@/lib/storage";
import Link from "next/link";

interface RecipeItem {
  ingredient_id: string;
  quantity: number;
  bulk_amount?: number;
  bulk_yield?: number;
}

export default function Recipes() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [recipe, setRecipe] = useState<RecipeItem[]>([]);
  
  // Inline bulk calculator state
  const [bulkEditIdx, setBulkEditIdx] = useState<number | null>(null);
  const [bulkInputValue, setBulkInputValue] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setMenuItems(storage.getMenuItems());
      setIngredients(storage.getIngredients());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const startEditing = (itemId: number) => {
    const item = menuItems.find(i => i.id === itemId);
    setEditingItemId(itemId);
    setRecipe(item?.recipe || []);
  };

  const cancelEditing = () => {
    setEditingItemId(null);
    setRecipe([]);
    setBulkEditIdx(null);
    setBulkInputValue("");
  };

  const addIngredient = () => {
    setRecipe([...recipe, { ingredient_id: "", quantity: 1 }]);
  };

  const updateRecipeLine = (index: number, field: keyof RecipeItem, value: string | number) => {
    const updated = [...recipe];
    if (field === "ingredient_id") {
      updated[index].ingredient_id = value as string;
    } else {
      updated[index].quantity = Number(value) || 0;
    }
    setRecipe(updated);
  };

  const removeRecipeLine = (index: number) => {
    setRecipe(recipe.filter((_, i) => i !== index));
  };

  const applyBulkRatio = (index: number) => {
    const line = recipe[index];
    if (!line.ingredient_id) return;

    // Strip everything except numbers, dots, and the slash (e.g., "1 kg / 100" -> "1/100")
    const cleaned = bulkInputValue.replace(/[^0-9./]/g, "");
    const parts = cleaned.split("/");

    if (parts.length !== 2) {
      alert("Please use the format: 1 / 100");
      return;
    }

    const bulk = parseFloat(parts[0]);
    const yieldCount = parseFloat(parts[1]);

    if (isNaN(bulk) || isNaN(yieldCount) || yieldCount === 0) {
      alert("Invalid numbers. Please try again.");
      return;
    }

    const perUnit = bulk / yieldCount;

    const updated = [...recipe];
    updated[index] = {
      ...updated[index],
      quantity: Number(perUnit.toFixed(4)),
      bulk_amount: bulk,
      bulk_yield: yieldCount,
    };
    setRecipe(updated);
    setBulkEditIdx(null);
    setBulkInputValue("");
  };

  const saveRecipe = () => {
    if (editingItemId === null) return;

    const validRecipe = recipe.filter(r => r.ingredient_id && r.quantity > 0);

    storage.updateMenuItem(editingItemId, {
      recipe: validRecipe.length > 0 ? validRecipe : undefined,
    });

    setMenuItems(storage.getMenuItems());
    cancelEditing();
  };

  const getIngName = (id: string) => ingredients.find(i => i.id === id)?.name || "Unknown";
  const getIngUnit = (id: string) => ingredients.find(i => i.id === id)?.unit || "unit";

  const getItemCost = (item: MenuItem) => {
    if (!item.recipe || item.recipe.length === 0) return 0;
    let totalCost = 0;
    item.recipe.forEach(recipeLine => {
      const ingredient = ingredients.find(i => i.id === recipeLine.ingredient_id);
      if (ingredient) {
        totalCost += recipeLine.quantity * ingredient.cost_per_unit;
      }
    });
    return totalCost;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/menu">
            <button className="p-2 hover:bg-zinc-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-zinc-400" />
            </button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-white">Recipe Management</h1>
            <p className="text-zinc-400 mt-1">Link menu items to ingredients for inventory tracking and cost calculation.</p>
          </div>
        </div>

        {/* Menu Items List */}
        <div className="space-y-3">
          {menuItems.map(item => {
            const cost = getItemCost(item);
            const profit = item.price - cost;
            const margin = item.price > 0 ? (profit / item.price) * 100 : 0;

            return (
              <Card key={item.id} className="bg-zinc-900 border-zinc-800">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-zinc-800 rounded-lg flex items-center justify-center text-2xl">
                        {item.image}
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">{item.name}</h3>
                        <p className="text-sm text-zinc-500">{item.category} · ${item.price.toFixed(2)}</p>
                        
                        {item.recipe && item.recipe.length > 0 ? (
                          <div className="text-xs mt-1 space-y-1">
                            <p className="text-emerald-400 flex items-center gap-1">
                              <Package className="w-3 h-3" /> Recipe mapped ({item.recipe.length} ingredients)
                            </p>
                            <div className="text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
                              <span>Cost: <span className="text-white font-medium">${cost.toFixed(2)}</span></span>
                              <span>Profit: <span className={`font-medium ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>${profit.toFixed(2)}</span></span>
                            </div>
                                                        {/* Show a preview of the bulk formats */}
                            <div className="flex flex-wrap gap-1 mt-1">
                              {item.recipe.slice(0, 4).map((r, i) => {
                                const ing = ingredients.find(ing => ing.id === r.ingredient_id);
                                if (!ing) return null;
                                
                                // Shorten unit names: liters -> L, kilograms -> kg
                                const shortUnit = ing.unit === "liters" ? "L" : 
                                                 ing.unit === "kilograms" ? "kg" : 
                                                 ing.unit;
                                
                                const displayText = (r.bulk_amount && r.bulk_yield) 
                                  ? `${r.bulk_amount}${shortUnit} / ${r.bulk_yield}` 
                                  : `${r.quantity}${shortUnit}`;
                                
                                return (
                                  <span key={i} className="text-[10px] bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded border border-zinc-700">
                                    {displayText}
                                  </span>
                                );
                              })}
                              {item.recipe.length > 4 && (
                                <span className="text-[10px] text-zinc-500 px-1.5 py-0.5 border border-zinc-800 rounded">+{item.recipe.length - 4}</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-zinc-500 mt-1">No recipe mapped</p>
                        )}
                      </div>
                    </div>
                    <Button
                      onClick={() => startEditing(item.id)}
                      variant="outline"
                      className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                    >
                      {item.recipe && item.recipe.length > 0 ? "Edit Recipe" : "Add Recipe"}
                    </Button>
                  </div>

                  {/* Recipe Editor (inline) */}
                  {editingItemId === item.id && (
                    <div className="mt-4 pt-4 border-t border-zinc-800 space-y-3">
                      <div className="space-y-3">
                        {recipe.map((line, idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex gap-2 items-center">
                              <select
                                value={line.ingredient_id}
                                onChange={(e) => updateRecipeLine(idx, "ingredient_id", e.target.value)}
                                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white"
                              >
                                <option value="">Select Ingredient...</option>
                                {ingredients
                                  .filter(ing => !recipe.some((r, i) => i !== idx && r.ingredient_id === ing.id))
                                  .map(ing => (
                                    <option key={ing.id} value={ing.id}>{ing.name} ({ing.unit})</option>
                                  ))}
                              </select>
                              
                              <div className="flex gap-1 items-center">
                                <Input
                                  type="number"
                                  step="0.0001"
                                  value={line.quantity}
                                  onChange={(e) => updateRecipeLine(idx, "quantity", e.target.value)}
                                  className="w-24 bg-zinc-950 border-zinc-800 text-white"
                                  placeholder="Qty"
                                />
                                <span className="text-xs text-zinc-500 w-12">
                                  {line.ingredient_id ? getIngUnit(line.ingredient_id) : ""}
                                </span>
                              </div>

                              {/* Bulk Calculator Button */}
                              {line.ingredient_id && (
                                <button
                                  onClick={() => {
                                    setBulkEditIdx(bulkEditIdx === idx ? null : idx);
                                    setBulkInputValue(
                                      line.bulk_amount && line.bulk_yield 
                                        ? `${line.bulk_amount} / ${line.bulk_yield}` 
                                        : ""
                                    );
                                  }}
                                  className={`text-xs underline px-2 py-1 flex items-center gap-1 ${
                                    bulkEditIdx === idx ? "text-white" : "text-emerald-400 hover:text-emerald-300"
                                  }`}
                                  title="Calculate from bulk usage"
                                >
                                  <Calculator className="w-3 h-3" /> Bulk
                                </button>
                              )}

                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => removeRecipeLine(idx)}
                                className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>

                            {/* INLINE BULK INPUT (Appears when Bulk is clicked) */}
                            {bulkEditIdx === idx && (
                              <div className="flex items-center gap-3 ml-4 py-2 animate-in fade-in slide-in-from-top-1">
                                <span className="text-sm text-zinc-400 whitespace-nowrap">Batch Ratio:</span>
                                <Input
                                  type="text"
                                  value={bulkInputValue}
                                  onChange={(e) => setBulkInputValue(e.target.value)}
                                  placeholder="e.g. 1 / 100"
                                  className="w-40 bg-zinc-800 border-zinc-700 text-white text-base h-9"
                                  autoFocus
                                  onKeyDown={(e) => e.key === "Enter" && applyBulkRatio(idx)}
                                />
                                <Button 
                                  size="sm" 
                                  onClick={() => applyBulkRatio(idx)} 
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                  Apply
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={addIngredient}
                          variant="outline"
                          className="border-zinc-700 text-zinc-300 hover:bg-zinc-800 gap-2"
                        >
                          <Plus className="w-4 h-4" /> Add Ingredient
                        </Button>
                        <div className="flex-1" />
                        <Button
                          onClick={cancelEditing}
                          variant="outline"
                          className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={saveRecipe}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                        >
                          <Save className="w-4 h-4" /> Save Recipe
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {menuItems.length === 0 && (
          <div className="text-center py-12 text-zinc-500">
            No menu items found. Create menu items first.
          </div>
        )}
      </div>
    </div>
  );
}