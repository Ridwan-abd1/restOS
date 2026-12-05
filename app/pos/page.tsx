"use client";

import { useState, useEffect } from "react";
import {
  Plus, Search, ShoppingBag, X, CreditCard, Banknote, Minus, Trash2,
  Coffee, Utensils, IceCream, Salad, MessageCircle, Phone, HandCoins, ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { storage, type MenuItem } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { statusLabel, statusBadgeColor, prepTimeLabel } from "@/lib/availability";
import { addLoan } from "@/lib/loans";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
}

interface RestaurantSettings {
  name: string;
  momoNumber: string;
}

function getRestaurantSettings(): RestaurantSettings {
  if (typeof window === "undefined") return { name: "Our Restaurant", momoNumber: "078X-XXX-XXX" };
  try {
    const raw = localStorage.getItem("restaurantSettings");
    const parsed = raw ? JSON.parse(raw) : {};
    return { name: parsed.name || "Our Restaurant", momoNumber: parsed.momoNumber || "078X-XXX-XXX" };
  } catch {
    return { name: "Our Restaurant", momoNumber: "078X-XXX-XXX" };
  }
}

function sendWhatsAppBill(cart: CartItem[], total: number) {
  const settings = getRestaurantSettings();
  const itemsList = cart.map((i) => `• ${i.quantity}x ${i.name} (${formatMoney(i.price * i.quantity)})`).join("\n");
  const message =
    `Hello! Your order at *${settings.name}* is ready. 🍔\n\n*Order Summary:*\n${itemsList}\n\n` +
    `*Total: ${formatMoney(total)}*\n\nPlease send payment to our official MoMo: *${settings.momoNumber}*\n\nThank you!`;
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
}

function sendSMSBill(cart: CartItem[], total: number) {
  const settings = getRestaurantSettings();
  const itemsList = cart.map((i) => `${i.quantity}x ${i.name}`).join(", ");
  const message = `Order at ${settings.name}: ${itemsList}. Total: ${formatMoney(total)}. Pay to MoMo: ${settings.momoNumber}`;
  window.location.href = `sms:?body=${encodeURIComponent(message)}`;
}

export default function POSPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setMenuItems(storage.getMenuItems());
      setIsLoaded(true);
    }, 0);
    const tick = () =>
      setCurrentTime(new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }));
    tick();
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Loan state
  const [loanMode, setLoanMode] = useState(false);
  const [loanName, setLoanName] = useState("");
  const [loanPhone, setLoanPhone] = useState("");

  const getTimeOfDay = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning ☀️";
    if (hour < 17) return "Good Afternoon 🌤️";
    return "Good Evening 🌙";
  };

  const categories = [
    { name: "All", icon: null },
    { name: "Mains", icon: <Utensils className="w-4 h-4" /> },
    { name: "Sides", icon: <Salad className="w-4 h-4" /> },
    { name: "Drinks", icon: <Coffee className="w-4 h-4" /> },
    { name: "Desserts", icon: <IceCream className="w-4 h-4" /> },
    { name: "Starters", icon: <Utensils className="w-4 h-4" /> },
  ];

  const filteredItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === "All" || item.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const isItemAvailable = (item: MenuItem) => item.status !== "unavailable";

  const addToCart = (item: MenuItem) => {
    if (!isItemAvailable(item)) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) return prev.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i));
      if (prev.length === 0) setIsCartOpen(true);
      return [...prev, { id: item.id, name: item.name, price: item.price, quantity: 1, image: item.image }];
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id: number) => {
    setCart((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      if (updated.length === 0) setIsCartOpen(false);
      return updated;
    });
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = subtotal * 0.1;
  const total = subtotal + tax;
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const resetAfterOrder = () => {
    setCart([]);
    setIsCartOpen(false);
    setLoanMode(false);
    setLoanName("");
    setLoanPhone("");
  };

  const handleCheckout = async (method: "cash" | "card") => {
    if (cart.length === 0) return;
    setIsSubmitting(true);
    try {
      const order = storage.saveOrder({
        items: cart.map((item) => ({ name: item.name, quantity: item.quantity, price: item.price })),
        status: "new",
        type: "dine-in",
        total,
      });
      storage.deductInventoryForOrder(order);
      alert(`✅ Order #${order.order_number} saved!\nTotal: ${formatMoney(total)}\nPayment: ${method.toUpperCase()}\nSent to Kitchen!`);
      resetAfterOrder();
    } catch (error) {
      console.error("Error:", error);
      alert("Error saving order");
    } finally {
      setIsSubmitting(false);
    }
  };

  // LOAN: dishes + cost + date + time auto-captured from cart. Staff only types the name.
  const handleLoanCheckout = async () => {
    if (cart.length === 0) return;
    if (!loanName.trim()) {
      alert("Please enter the customer's name before recording a loan.");
      return;
    }
    setIsSubmitting(true);
    try {
      const order = storage.saveOrder({
        items: cart.map((item) => ({ name: item.name, quantity: item.quantity, price: item.price })),
        status: "new",
        type: "dine-in",
        total,
      });
      storage.deductInventoryForOrder(order);

      addLoan({
        order_number: order.order_number,
        customer_name: loanName.trim(),
        customer_phone: loanPhone.trim(),
        items: cart.map((item) => ({ name: item.name, quantity: item.quantity, price: item.price })),
        total,
      });

      alert(
        `📝 Loan recorded for ${loanName.trim()}!\n` +
          `Order #${order.order_number} • ${formatMoney(total)}\n` +
          `Date & time saved automatically.\n` +
          `Food sent to Kitchen. Find it under the Loans page.`
      );
      resetAfterOrder();
    } catch (error) {
      console.error("Error:", error);
      alert("Error recording loan");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col relative bg-zinc-950 text-zinc-100">
      {/* Header */}
      <div className="border-b border-zinc-800 px-8 py-5 flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Point of Sale</h1>
          <p className="text-zinc-400 text-sm mt-1">Ring up orders quickly and efficiently.</p>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right hidden md:block">
            <p className="text-sm text-zinc-400">{getTimeOfDay()}</p>
            <p className="text-lg font-bold text-white tabular-nums">{currentTime}</p>
          </div>

          {cart.length > 0 && !isCartOpen && (
            <Button
              onClick={() => setIsCartOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              {totalItems} Items • {formatMoney(total)}
            </Button>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Search + Filters */}
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <Input
                placeholder="Search menu items..."
                className="pl-10 h-11"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {categories.map((cat) => (
                <Button
                  key={cat.name}
                  variant="outline"
                  onClick={() => setActiveCategory(cat.name)}
                  className={`h-11 gap-2 ${
                    activeCategory === cat.name
                      ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                      : ""
                  }`}
                >
                  {cat.icon}
                  {cat.name}
                </Button>
              ))}
            </div>
          </div>

          {!isLoaded && <div className="text-center py-12 text-zinc-500">Loading menu items...</div>}

          {/* Menu grid */}
          {isLoaded && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item) => {
                const available = isItemAvailable(item);
                const status = item.status || "available";
                const prepTime = prepTimeLabel(item.prep_time_minutes);
                return (
                  <Card
                    key={item.id}
                    onClick={() => addToCart(item)}
                    className={`transition-all group cursor-pointer ${
                      available ? "hover:border-emerald-500/50 active:scale-[0.98]" : "opacity-50 cursor-not-allowed grayscale"
                    }`}
                  >
                    <CardContent className="p-4 flex items-start justify-between">
                      <div className="flex gap-4">
                        <div className="w-16 h-16 bg-zinc-800/50 rounded-lg flex items-center justify-center text-3xl flex-shrink-0">
                          {item.image}
                        </div>
                        <div>
                          <h3 className="font-semibold text-white">{item.name}</h3>
                          <p className="text-sm text-zinc-500 mt-1">{item.category}</p>
                          <p className="text-lg font-bold text-emerald-400 mt-2">{formatMoney(item.price)}</p>
                          {status === "delayed" && prepTime && (
                            <p className="text-xs text-amber-400 mt-1">⏱️ {prepTime} prep</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {available ? (
                          <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-600 transition-colors">
                            <Plus className="w-5 h-5 text-emerald-400 group-hover:text-white" />
                          </div>
                        ) : (
                          <Badge variant="outline" className={statusBadgeColor("unavailable")}>
                            {statusLabel("unavailable", "staff")}
                          </Badge>
                        )}
                        {status === "delayed" && (
                          <Badge variant="outline" className={statusBadgeColor("delayed")}>
                            {statusLabel("delayed", "staff")}
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {isLoaded && filteredItems.length === 0 && (
            <div className="text-center py-12 text-zinc-500">No menu items found.</div>
          )}
        </div>
      </div>

      {/* Cart Drawer */}
      {isCartOpen && (
        <>
          <div className="absolute inset-0 bg-black/60 z-40" onClick={() => setIsCartOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-full max-w-md bg-zinc-900 border-l border-zinc-800 z-50 flex flex-col shadow-2xl">
            {/* Drawer header */}
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between flex-shrink-0">
              <h2 className="text-lg font-bold flex items-center gap-2 text-white">
                <ShoppingBag className="w-5 h-5 text-emerald-400" />
                Current Order
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setIsCartOpen(false)} className="text-zinc-400 hover:text-white hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* Drawer items */}
            <div className="flex-1 overflow-hidden">
              <ScrollArea className="h-full p-5">
                {cart.length === 0 ? (
                  <div className="text-center text-zinc-500 py-12">
                    <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>Cart is empty</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div key={item.id} className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <h4 className="font-semibold text-sm text-white">{item.name}</h4>
                            <p className="text-xs text-zinc-500">{formatMoney(item.price)} each</p>
                          </div>
                          <Button variant="ghost" size="icon" onClick={() => removeFromCart(item.id)} className="text-zinc-500 hover:text-red-400 h-6 w-6">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Button variant="outline" size="icon" onClick={() => updateQuantity(item.id, -1)} className="h-8 w-8 border-zinc-700 hover:bg-zinc-800">
                              <Minus className="w-3 h-3" />
                            </Button>
                            <span className="font-bold w-8 text-center text-white">{item.quantity}</span>
                            <Button variant="outline" size="icon" onClick={() => updateQuantity(item.id, 1)} className="h-8 w-8 border-zinc-700 hover:bg-zinc-800">
                              <Plus className="w-3 h-3" />
                            </Button>
                          </div>
                          <p className="font-bold text-emerald-400">{formatMoney(item.price * item.quantity)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Drawer footer / billing */}
            <div className="border-t border-zinc-800 p-5 space-y-4 flex-shrink-0 bg-zinc-900">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal</span>
                  <span>{formatMoney(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Tax (10%)</span>
                  <span>{formatMoney(tax)}</span>
                </div>
                <div className="flex justify-between text-xl font-bold pt-3 border-t border-zinc-800 text-white">
                  <span>Total</span>
                  <span className="text-emerald-400">{formatMoney(total)}</span>
                </div>
              </div>

              {/* WhatsApp / SMS */}
              <Button onClick={() => sendWhatsAppBill(cart, total)} disabled={cart.length === 0} className="w-full h-11 bg-green-600 hover:bg-green-700 text-white font-semibold gap-2">
                <MessageCircle className="w-5 h-5" /> Send Bill via WhatsApp
              </Button>
              <Button onClick={() => sendSMSBill(cart, total)} disabled={cart.length === 0} variant="outline" className="w-full h-11 border-zinc-700 text-zinc-300 hover:bg-zinc-800 font-semibold gap-2">
                <Phone className="w-5 h-5" /> Send Bill via SMS
              </Button>

              {/* ── Payment: normal mode ── */}
              {!loanMode && (
                <>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button onClick={() => handleCheckout("cash")} disabled={cart.length === 0 || isSubmitting} className="h-13 h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-lg gap-2">
                      <Banknote className="w-5 h-5" /> {isSubmitting ? "..." : "Cash"}
                    </Button>
                    <Button onClick={() => handleCheckout("card")} disabled={cart.length === 0 || isSubmitting} className="h-14 bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg gap-2">
                      <CreditCard className="w-5 h-5" /> {isSubmitting ? "..." : "Card"}
                    </Button>
                  </div>
                  {/* Loan entry button */}
                  <Button onClick={() => setLoanMode(true)} disabled={cart.length === 0} variant="outline" className="w-full h-12 border-amber-600/50 text-amber-400 hover:bg-amber-600/10 font-semibold gap-2">
                    <HandCoins className="w-5 h-5" /> Record as Loan (pay later)
                  </Button>
                </>
              )}

              {/* ── Payment: loan mode ── */}
              {loanMode && (
                <div className="space-y-3 pt-2 border-t border-amber-600/30">
                  <div className="flex items-center gap-2 text-amber-400">
                    <HandCoins className="w-5 h-5" />
                    <p className="text-sm font-semibold">Recording a loan — dishes & total saved automatically</p>
                  </div>
                  <Input
                    placeholder="Customer name (required)"
                    value={loanName}
                    onChange={(e) => setLoanName(e.target.value)}
                    className="bg-zinc-950 border-zinc-700 text-white"
                    autoFocus
                  />
                  <Input
                    placeholder="Phone number (optional)"
                    value={loanPhone}
                    onChange={(e) => setLoanPhone(e.target.value)}
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Button onClick={() => setLoanMode(false)} variant="outline" className="h-12 border-zinc-700 text-zinc-300 hover:bg-zinc-800 gap-2">
                      <ArrowLeft className="w-4 h-4" /> Back
                    </Button>
                    <Button onClick={handleLoanCheckout} disabled={isSubmitting || !loanName.trim()} className="h-12 bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2">
                      <HandCoins className="w-4 h-4" /> {isSubmitting ? "..." : "Confirm Loan"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}