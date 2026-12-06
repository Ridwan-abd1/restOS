"use client";

import { useState, useEffect } from "react";
import {
  Plus, Minus, ShoppingBag, X, CheckCircle2,
  MessageSquare, Package, Edit3, Phone, MapPin, User, CreditCard, Banknote, Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { storage, type MenuItem } from "@/lib/storage";
import { formatMoney } from "@/lib/format";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
  notes?: string;
}

type PaymentMethod = "cash" | "momo" | "airtel";

export default function OnlineOrderPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderConfirmed, setOrderConfirmed] = useState<number | null>(null);
  const [editingNotesId, setEditingNotesId] = useState<number | null>(null);

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  useEffect(() => {
    const timer = setTimeout(() => setMenuItems(storage.getMenuItems()), 0);
    return () => clearTimeout(timer);
  }, []);

  const visibleItems = menuItems.filter((item) => item.status !== "unavailable");

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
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

  const updateNotes = (id: number, notes: string) => {
    setCart((prev) => prev.map((item) => (item.id === id ? { ...item, notes } : item)));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = subtotal > 0 ? 1500 : 0;
  const total = subtotal + deliveryFee;
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const canSubmit =
    cart.length > 0 &&
    customerName.trim() !== "" &&
    customerPhone.trim() !== "" &&
    deliveryAddress.trim() !== "";

  const handleSubmitOrder = () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      const order = storage.saveOrder({
        items: cart.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          notes: item.notes?.trim() || undefined,
        })),
        status: "new",
        type: "delivery",
        total,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        delivery_address: deliveryAddress.trim(),
        payment_method: paymentMethod,
      });
      storage.deductInventoryForOrder(order);

      setOrderConfirmed(order.order_number);
      setCart([]);
      setIsCartOpen(false);
      setCustomerName("");
      setCustomerPhone("");
      setDeliveryAddress("");
    } catch (error) {
      console.error("Error:", error);
      alert("Error placing order");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Confirmation screen ──
  if (orderConfirmed !== null) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-sm w-full text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-emerald-500/20 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white">Order Placed!</h1>
            <p className="text-zinc-400 mt-2">
              Your order <span className="text-emerald-400 font-bold">#{orderConfirmed}</span> is being prepared.
            </p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 text-left space-y-2">
            <p className="text-sm text-zinc-400 flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-400" /> Delivery to your address
            </p>
            <p className="text-sm text-zinc-400 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              {paymentMethod === "cash" ? "Pay on delivery" : paymentMethod === "momo" ? "MTN Mobile Money" : "Airtel Money"}
            </p>
            <p className="text-sm text-zinc-400 flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" /> We will call you to confirm
            </p>
          </div>
          <Button
            onClick={() => setOrderConfirmed(null)}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12"
          >
            Order More
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-28">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Order Online</h1>
            <p className="text-xs text-zinc-500">Delivered fresh to your door</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span>Delivering now</span>
          </div>
        </div>
      </div>

      {/* Menu */}
      <div className="max-w-3xl mx-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleItems.map((item) => (
            <Card
              key={item.id}
              onClick={() => addToCart(item)}
              className="bg-zinc-900 border-zinc-800 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <CardContent className="p-4 flex gap-3">
                <div className="w-14 h-14 bg-zinc-800 rounded-lg flex items-center justify-center text-2xl flex-shrink-0">
                  {item.image}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-white truncate">{item.name}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">{item.category}</p>
                  <p className="text-emerald-400 font-bold mt-1">{formatMoney(item.price)}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {visibleItems.length === 0 && (
          <div className="text-center py-12 text-zinc-500">
            <p>Menu is loading or currently unavailable.</p>
          </div>
        )}
      </div>

      {/* Floating Cart Button */}
      {totalItems > 0 && !isCartOpen && (
        <button
          onClick={() => setIsCartOpen(true)}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-2xl shadow-emerald-900/50 px-6 py-4 flex items-center gap-3 font-semibold"
        >
          <ShoppingBag className="w-5 h-5" />
          <span>View Order</span>
          <span className="bg-emerald-500 rounded-full px-2 py-0.5 text-sm">{totalItems}</span>
          <span className="font-bold">{formatMoney(total)}</span>
        </button>
      )}

      {/* Cart + Checkout Drawer */}
      {isCartOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setIsCartOpen(false)} />
          <div className="fixed bottom-0 left-0 right-0 z-50 bg-zinc-900 border-t border-zinc-800 rounded-t-3xl max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-white">Your Order</h2>
              <button onClick={() => setIsCartOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.length === 0 ? (
                <p className="text-center text-zinc-500 py-8">Your cart is empty</p>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-zinc-800 rounded flex items-center justify-center text-xl shrink-0">
                        {item.image}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-white truncate">{item.name}</p>
                        <p className="text-xs text-zinc-500">{formatMoney(item.price * item.quantity)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => updateQuantity(item.id, -1)} className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-bold w-6 text-center text-white">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, 1)} className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    {/* Notes */}
                    <div className="mt-2 pt-2 border-t border-zinc-800">
                      {editingNotesId === item.id ? (
                        <div className="space-y-2">
                          <textarea
                            autoFocus
                            defaultValue={item.notes || ""}
                            onBlur={(e) => { updateNotes(item.id, e.target.value); setEditingNotesId(null); }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                updateNotes(item.id, e.currentTarget.value);
                                setEditingNotesId(null);
                              }
                            }}
                            placeholder="e.g., extra spicy, no onions..."
                            className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
                            rows={2}
                          />
                        </div>
                      ) : item.notes ? (
                        <button onClick={() => setEditingNotesId(item.id)} className="w-full flex items-start gap-2 text-left group">
                          <MessageSquare className="w-3 h-3 text-amber-400 mt-0.5 shrink-0" />
                          <p className="text-xs text-amber-400 italic flex-1">{item.notes}</p>
                          <Edit3 className="w-3 h-3 text-zinc-600 group-hover:text-zinc-400 shrink-0" />
                        </button>
                      ) : (
                        <button onClick={() => setEditingNotesId(item.id)} className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-emerald-400 transition-colors">
                          <MessageSquare className="w-3 h-3" />
                          <span>Add special instructions</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}

              {/* ── Delivery Details Form ── */}
              {cart.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-400" /> Delivery Details
                  </h3>

                  <div className="space-y-3">
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <Input
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Your full name"
                        className="bg-zinc-950 border-zinc-800 text-white pl-10"
                      />
                    </div>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <Input
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Phone number (e.g., 078xxxxxxx)"
                        type="tel"
                        className="bg-zinc-950 border-zinc-800 text-white pl-10"
                      />
                    </div>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
                      <textarea
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Delivery address (e.g., Kacyiru, near Utexrwa)"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
                        rows={2}
                      />
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div>
                    <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" /> Payment Method
                    </h4>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        onClick={() => setPaymentMethod("cash")}
                        className={`flex items-center gap-3 py-3 px-4 rounded-lg border-2 transition-all text-left ${
                          paymentMethod === "cash"
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                        }`}
                      >
                        <Banknote className={`w-5 h-5 ${paymentMethod === "cash" ? "text-emerald-400" : "text-zinc-500"}`} />
                        <div>
                          <p className={`text-sm font-semibold ${paymentMethod === "cash" ? "text-emerald-400" : "text-zinc-300"}`}>Cash on Delivery</p>
                          <p className="text-xs text-zinc-500">Pay when your food arrives</p>
                        </div>
                      </button>
                      <button
                        onClick={() => setPaymentMethod("momo")}
                        className={`flex items-center gap-3 py-3 px-4 rounded-lg border-2 transition-all text-left ${
                          paymentMethod === "momo"
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                        }`}
                      >
                        <Smartphone className={`w-5 h-5 ${paymentMethod === "momo" ? "text-emerald-400" : "text-zinc-500"}`} />
                        <div>
                          <p className={`text-sm font-semibold ${paymentMethod === "momo" ? "text-emerald-400" : "text-zinc-300"}`}>MTN Mobile Money</p>
                          <p className="text-xs text-zinc-500">We will send a payment request</p>
                        </div>
                      </button>
                      <button
                        onClick={() => setPaymentMethod("airtel")}
                        className={`flex items-center gap-3 py-3 px-4 rounded-lg border-2 transition-all text-left ${
                          paymentMethod === "airtel"
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                        }`}
                      >
                        <Smartphone className={`w-5 h-5 ${paymentMethod === "airtel" ? "text-emerald-400" : "text-zinc-500"}`} />
                        <div>
                          <p className={`text-sm font-semibold ${paymentMethod === "airtel" ? "text-emerald-400" : "text-zinc-300"}`}>Airtel Money</p>
                          <p className="text-xs text-zinc-500">We will send a payment request</p>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-zinc-800 p-4 space-y-3 shrink-0">
              <div className="space-y-1 text-sm">
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal</span>
                  <span>{formatMoney(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Delivery Fee</span>
                  <span>{formatMoney(deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-zinc-800 text-white">
                  <span>Total</span>
                  <span className="text-emerald-400">{formatMoney(total)}</span>
                </div>
              </div>
              <Button
                onClick={handleSubmitOrder}
                disabled={!canSubmit || isSubmitting}
                className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting
                  ? "Placing Order..."
                  : !canSubmit
                  ? "Fill in your details to order"
                  : `Place Delivery Order • ${formatMoney(total)}`}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}