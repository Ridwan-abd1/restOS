"use client";

import { useState } from "react";
import { Plus, Minus, Trash2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

// Mock menu data
const menuItems = [
  { id: 1, name: "Wagyu Burger", category: "Mains", price: 18.00, image: "🍔" },
  { id: 2, name: "Truffle Fries", category: "Sides", price: 8.50, image: "🍟" },
  { id: 3, name: "Spicy Tuna Roll", category: "Mains", price: 14.00, image: "🍣" },
  { id: 4, name: "Matcha Latte", category: "Drinks", price: 6.00, image: "🍵" },
  { id: 5, name: "Chocolate Cake", category: "Desserts", price: 9.00, image: "🍰" },
  { id: 6, name: "Caesar Salad", category: "Starters", price: 12.00, image: "🥗" },
  { id: 7, name: "Margherita Pizza", category: "Mains", price: 16.00, image: "🍕" },
  { id: 8, name: "Coca Cola", category: "Drinks", price: 3.50, image: "🥤" },
  { id: 9, name: "Garlic Bread", category: "Sides", price: 5.00, image: "🍞" },
];

const categories = ["All", "Mains", "Sides", "Drinks", "Desserts", "Starters"];

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
}

export default function POS() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([]);

  const filteredItems = menuItems.filter(
    (item) => activeCategory === "All" || item.category === activeCategory
  );

  const addToCart = (item: typeof menuItems[0]) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id: number) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = subtotal * 0.1;
  const total = subtotal + tax;

  const handleCheckout = (method: "cash" | "card") => {
    alert(`Order completed! Payment method: ${method.toUpperCase()}\nTotal: $${total.toFixed(2)}`);
    setCart([]);
  };

  return (
    <div className="h-screen bg-zinc-950 text-zinc-100 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-zinc-900 border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShoppingBag className="w-6 h-6 text-emerald-400" />
          <h1 className="text-xl font-bold">Restaurant POS</h1>
        </div>
        <div className="text-sm text-zinc-400">
          Friday, November 27, 2026 • 4:27 PM
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left: Categories */}
        <div className="w-48 bg-zinc-900 border-r border-zinc-800 p-4">
          <div className="space-y-2">
            {categories.map((category) => (
              <Button
                key={category}
                variant="ghost"
                onClick={() => setActiveCategory(category)}
                className={`w-full justify-start text-left h-12 ${
                  activeCategory === category
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                {category}
              </Button>
            ))}
          </div>
        </div>

        {/* Middle: Items Grid */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredItems.map((item) => (
              <Card
                key={item.id}
                onClick={() => addToCart(item)}
                className="bg-zinc-900 border-zinc-800 hover:border-emerald-500 cursor-pointer transition-all hover:scale-105 active:scale-95"
              >
                <CardContent className="p-6 text-center">
                  <div className="text-5xl mb-3">{item.image}</div>
                  <h3 className="font-semibold text-white mb-2">{item.name}</h3>
                  <p className="text-lg font-bold text-emerald-400">
                    ${item.price.toFixed(2)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Right: Cart */}
        <div className="w-96 bg-zinc-900 border-l border-zinc-800 flex flex-col">
          <div className="p-4 border-b border-zinc-800">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" />
              Current Order
              <Badge variant="secondary" className="ml-auto">
                {cart.reduce((sum, item) => sum + item.quantity, 0)} items
              </Badge>
            </h2>
          </div>

          <ScrollArea className="flex-1 p-4">
            {cart.length === 0 ? (
              <div className="text-center text-zinc-500 py-12">
                <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>Cart is empty</p>
                <p className="text-sm mt-1">Tap items to add them</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <Card key={item.id} className="bg-zinc-950 border-zinc-800">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h4 className="font-semibold text-sm">{item.name}</h4>
                          <p className="text-xs text-zinc-500">
                            ${item.price.toFixed(2)} each
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeFromCart(item.id)}
                          className="text-zinc-500 hover:text-red-400 h-6 w-6"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => updateQuantity(item.id, -1)}
                            className="h-8 w-8"
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="font-bold w-8 text-center">
                            {item.quantity}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => updateQuantity(item.id, 1)}
                            className="h-8 w-8"
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                        <p className="font-bold text-emerald-400">
                          ${(item.price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Totals */}
          <div className="border-t border-zinc-800 p-4 space-y-2">
            <div className="flex justify-between text-sm text-zinc-400">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm text-zinc-400">
              <span>Tax (10%)</span>
              <span>${tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold pt-2 border-t border-zinc-800">
              <span>Total</span>
              <span className="text-emerald-400">${total.toFixed(2)}</span>
            </div>
          </div>

          {/* Checkout Buttons */}
          <div className="p-4 space-y-2 border-t border-zinc-800">
            <Button
              onClick={() => handleCheckout("cash")}
              disabled={cart.length === 0}
              className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-lg"
            >
              💵 Cash
            </Button>
            <Button
              onClick={() => handleCheckout("card")}
              disabled={cart.length === 0}
              className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg"
            >
              💳 Card
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}