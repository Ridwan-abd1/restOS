import type { Order, Purchase } from "../storage";
import type { IntelSettings } from "./data";
import { DAY_MS, localDateKey, localDayStart, localWeekday, ms } from "./time";

const WINDOW = 28;
const sub = (o: Order) => o.items.reduce((s, i) => s + i.price * i.quantity, 0);

// ── Bilingual alert strings ──────────────────────────────────
const EN_CASHFLOW = {
  enterCash: "Enter your cash on hand",
  enterCashDetail: "The forecast needs today's cash balance. Type it in the box above and press Save.",
  overdueSingular: "supplier bill is overdue",
  overduePlural: "supplier bills are overdue",
  overdueDetail: "past its due date. Late payment can cost you credit terms and good prices.",
  dueSoonTitle: "due in the next 7 days",
  dueSoonDetailSingular: "bill, first due in",
  dueSoonDetailPlural: "bills, first due in",
  daySingular: "day",
  dayPlural: "days",
  cashRunOut: "Cash is projected to run out",
  cashRunOutDetail: "At the current pace the balance goes below zero on",
  cashRunOutAction: "Delay a purchase, collect cash, or move a supplier payment.",
  dipBelowReserve: "Cash will dip below your reserve",
  dipDetail: "The balance falls under",
  dipLowest: "lowest",
  spendingAbove: "Spending is",
  spendingAboveSuffix: "% above normal this week",
  spendingDetail: "against a usual",
  spendingWeek: "a week.",
  largePurchase: "Unusually large purchase on",
  largePurchaseDetail: "from",
  largePurchaseTimes: "about",
  largePurchaseNormal: "x a normal day.",
  topSupplierTitle: "takes",
  topSupplierSuffix: "% of your spending",
  topSupplierDetail: "Relying on one supplier is a risk. Ask for a second quote on the biggest items.",
};

const AR_CASHFLOW = {
  enterCash: "أدخل النقد المتوفر",
  enterCashDetail: "تحتاج التوقعات إلى رصيد النقد اليوم. اكتبه في المربع أعلاه واضغط حفظ.",
  overdueSingular: "فاتورة مورد متأخرة",
  overduePlural: "فواتير موردين متأخرة",
  overdueDetail: "تجاوزت تاريخ الاستحقاق. الدفع المتأخر قد يكلفك شروط الائتمان والأسعار الجيدة.",
  dueSoonTitle: "مستحقة خلال 7 أيام",
  dueSoonDetailSingular: "فاتورة، أول استحقاق خلال",
  dueSoonDetailPlural: "فواتير، أول استحقاق خلال",
  daySingular: "يوم",
  dayPlural: "أيام",
  cashRunOut: "من المتوقع نفاد النقد",
  cashRunOutDetail: "بالوتيرة الحالية ينخفض الرصيد تحت الصفر في",
  cashRunOutAction: "أجّل شراءً، اجمع نقداً، أو حرّك دفعة مورد.",
  dipBelowReserve: "سينخفض النقد تحت احتياطيك",
  dipDetail: "ينخفض الرصيد تحت",
  dipLowest: "الأدنى",
  spendingAbove: "الإنفاق أعلى بنسبة",
  spendingAboveSuffix: "% فوق المعتاد هذا الأسبوع",
  spendingDetail: "مقابل معتاد",
  spendingWeek: "أسبوعياً.",
  largePurchase: "شراء كبير غير معتاد في",
  largePurchaseDetail: "من",
  largePurchaseTimes: "حوالي",
  largePurchaseNormal: "ضعف يوم عادي.",
  topSupplierTitle: "يستحوذ على",
  topSupplierSuffix: "% من إنفاقك",
  topSupplierDetail: "الاعتماد على مورد واحد خطر. اطلب عرض سعر ثانٍ لأكبر الأصناف.",
};

export interface Payable {
  purchase: Purchase;
  due: number;
  daysToDue: number;
  status: "overdue" | "due_soon" | "later";
}

export function payables(purchases: Purchase[], termsDays: number, now: number): Payable[] {
  const today = localDayStart(now);
  return purchases
    .filter((p) => p.payment_status === "pending")
    .map((p): Payable => {
      const due = localDayStart(ms(p.purchase_date)) + termsDays * DAY_MS;
      const daysToDue = Math.round((due - today) / DAY_MS);
      return { purchase: p, due, daysToDue, status: daysToDue < 0 ? "overdue" : daysToDue <= 7 ? "due_soon" : "later" };
    })
    .sort((a, b) => a.due - b.due);
}

export interface ForecastDay {
  date: string;
  weekday: number;
  sales: number;
  fixed: number;
  restock: number;
  payments: number;
  balance: number;
}

export interface Forecast {
  days: ForecastDay[];
  avgDailySales: number;
  avgDailyRestock: number;
  dailyFixed: number;
  lowDay: ForecastDay | null;
  zeroDay: ForecastDay | null;
  lowest: ForecastDay | null;
}

export function forecast(input: {
  orders: Order[];
  purchases: Purchase[];
  monthlyFixed: number;
  settings: IntelSettings;
  now: number;
  horizon?: number;
}): Forecast {
  const { orders, purchases, monthlyFixed, settings, now } = input;
  const horizon = input.horizon ?? 14;
  const today = localDayStart(now);
  const start = today - (WINDOW - 1) * DAY_MS;
  const salesByWd = new Array<number>(7).fill(0);
  const occ = new Array<number>(7).fill(0);
  for (let i = 0; i < WINDOW; i++) occ[localWeekday(start + i * DAY_MS + 12 * 3600000)]++;
  let totalSales = 0;
  for (const o of orders) {
    const t = ms(o.created_at);
    if (t < start || t > now) continue;
    salesByWd[localWeekday(t)] += o.total;
    totalSales += o.total;
  }
  const avgDailySales = totalSales / WINDOW;
  const recent = purchases.filter((p) => ms(p.purchase_date) >= start).map((p) => p.total_cost).sort((a, b) => a - b);
  const median = recent.length ? recent[Math.floor(recent.length / 2)] : 0;
  const trimmed = recent.length && recent[recent.length - 1] > 3 * median ? recent.slice(0, -1) : recent;
  const avgDailyRestock = trimmed.reduce((s, x) => s + x, 0) / WINDOW;
  const dailyFixed = monthlyFixed / 30;
  const bills = payables(purchases, settings.payment_terms_days, now);
  let balance = settings.cash_on_hand;
  const days: ForecastDay[] = [];
  for (let d = 1; d <= horizon; d++) {
    const dayMs = today + d * DAY_MS;
    const w = localWeekday(dayMs + 12 * 3600000);
    const sales = occ[w] > 0 ? salesByWd[w] / occ[w] : avgDailySales;
    const payments = bills
      .filter((b) => Math.max(1, Math.round((b.due - today) / DAY_MS)) === d)
      .reduce((s, b) => s + b.purchase.total_cost, 0);
    balance += sales - dailyFixed - avgDailyRestock - payments;
    days.push({ date: localDateKey(dayMs + 12 * 3600000), weekday: w, sales, fixed: dailyFixed, restock: avgDailyRestock, payments, balance });
  }
  return {
    days,
    avgDailySales,
    avgDailyRestock,
    dailyFixed,
    lowDay: days.find((d) => d.balance < settings.min_reserve) ?? null,
    zeroDay: days.find((d) => d.balance < 0) ?? null,
    lowest: days.reduce<ForecastDay | null>((m, d) => (!m || d.balance < m.balance ? d : m), null),
  };
}

export interface SpendReport {
  thisWeek: number;
  previousAvg: number;
  weeklyChangePct: number | null;
  bigDays: { date: string; amount: number; suppliers: string[]; times: number }[];
  topSupplier: { name: string; sharePct: number } | null;
}

export function spendReport(purchases: Purchase[], now: number): SpendReport {
  const today = localDayStart(now);
  const start = today - (WINDOW - 1) * DAY_MS;
  const daily = new Map<string, { amount: number; suppliers: Set<string> }>();
  const bySupplier = new Map<string, number>();
  let total = 0;
  for (const p of purchases) {
    const t = ms(p.purchase_date);
    if (t < start || t > now) continue;
    const key = localDateKey(t);
    const e = daily.get(key) ?? { amount: 0, suppliers: new Set<string>() };
    e.amount += p.total_cost;
    e.suppliers.add(p.supplier_name);
    daily.set(key, e);
    bySupplier.set(p.supplier_name, (bySupplier.get(p.supplier_name) ?? 0) + p.total_cost);
    total += p.total_cost;
  }
  const series = Array.from({ length: WINDOW }, (_, i) => daily.get(localDateKey(start + i * DAY_MS + 12 * 3600000))?.amount ?? 0);
  const mean = series.reduce((a, b) => a + b, 0) / WINDOW;
  const sd = Math.sqrt(series.reduce((s, x) => s + (x - mean) ** 2, 0) / WINDOW);
  const week = (from: number, to: number) => series.slice(from, to).reduce((a, b) => a + b, 0);
  const thisWeek = week(WINDOW - 7, WINDOW);
  const previousAvg = (week(WINDOW - 28, WINDOW - 21) + week(WINDOW - 21, WINDOW - 14) + week(WINDOW - 14, WINDOW - 7)) / 3;
  const top = [...bySupplier.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    thisWeek,
    previousAvg,
    weeklyChangePct: previousAvg > 0 ? ((thisWeek - previousAvg) / previousAvg) * 100 : null,
    bigDays: [...daily.entries()]
      .filter(([, e]) => sd > 0 && e.amount > mean + 2 * sd)
      .map(([date, e]) => ({ date, amount: e.amount, suppliers: [...e.suppliers], times: e.amount / (mean || 1) }))
      .sort((a, b) => b.amount - a.amount),
    topSupplier: top && total > 0 ? { name: top[0], sharePct: (top[1] / total) * 100 } : null,
  };
}

export interface BreakEven {
  dailyFixed: number;
  foodCostPct: number;
  needed: number;
  soldToday: number;
  ordersToday: number;
  progressPct: number;
  topDish: { name: string; unitsNeeded: number; contribution: number } | null;
}

export function breakEvenToday(input: {
  orders: Order[];
  dishCost: Map<string, number>;
  prices: Map<string, number>;
  monthlyFixed: number;
  now: number;
}): BreakEven {
  const { orders, dishCost, prices, monthlyFixed, now } = input;
  const today = localDayStart(now);
  const start = today - (WINDOW - 1) * DAY_MS;
  let revenue = 0;
  let cogs = 0;
  let soldToday = 0;
  let ordersToday = 0;
  const units = new Map<string, number>();
  for (const o of orders) {
    const t = ms(o.created_at);
    if (t < start || t > now) continue;
    const s = sub(o);
    revenue += s;
    for (const it of o.items) {
      cogs += (dishCost.get(it.name) ?? 0) * it.quantity;
      units.set(it.name, (units.get(it.name) ?? 0) + it.quantity);
    }
    if (t >= today) {
      soldToday += s;
      ordersToday++;
    }
  }
  const dailyFixed = monthlyFixed / 30;
  const foodCostPct = revenue > 0 ? (cogs / revenue) * 100 : 0;
  const needed = dailyFixed / Math.max(0.05, 1 - foodCostPct / 100);
  const best = [...units.entries()].sort((a, b) => b[1] - a[1])[0];
  const contribution = best ? (prices.get(best[0]) ?? 0) - (dishCost.get(best[0]) ?? 0) : 0;
  return {
    dailyFixed,
    foodCostPct,
    needed,
    soldToday,
    ordersToday,
    progressPct: needed > 0 ? Math.min(100, (soldToday / needed) * 100) : 0,
    topDish: best && contribution > 0 ? { name: best[0], contribution, unitsNeeded: Math.ceil(dailyFixed / contribution) } : null,
  };
}

export interface Alert {
  level: "bad" | "warn" | "info";
  title: string;
  detail: string;
}

export function buildAlerts(
  input: {
    bills: Payable[];
    fc: Forecast;
    spend: SpendReport;
    settings: IntelSettings;
    fmt: (rwf: number) => string;
  },
  locale: "en" | "ar" = "en"
): Alert[] {
  const { bills, fc, spend, settings, fmt } = input;
  const L = locale === "ar" ? AR_CASHFLOW : EN_CASHFLOW;
  const out: Alert[] = [];
  const overdue = bills.filter((b) => b.status === "overdue");
  const soon = bills.filter((b) => b.status === "due_soon");
  const sum = (xs: Payable[]) => xs.reduce((s, b) => s + b.purchase.total_cost, 0);

  if (settings.cash_on_hand <= 0 && !settings.cash_updated_at) {
    out.push({ level: "info", title: L.enterCash, detail: L.enterCashDetail });
  }
  if (overdue.length) {
    out.push({
      level: "bad",
      title: `${overdue.length} ${overdue.length > 1 ? L.overduePlural : L.overdueSingular}`,
      detail: `${fmt(sum(overdue))} ${L.overdueDetail}`,
    });
  }
  if (soon.length) {
    const daysLeft = Math.max(0, soon[0].daysToDue);
    out.push({
      level: "warn",
      title: `${fmt(sum(soon))} ${L.dueSoonTitle}`,
      detail: `${soon.length} ${soon.length > 1 ? L.dueSoonDetailPlural : L.dueSoonDetailSingular} ${daysLeft} ${daysLeft === 1 ? L.daySingular : L.dayPlural} (${soon[0].purchase.supplier_name}).`,
    });
  }
  if (fc.zeroDay) {
    out.push({ level: "bad", title: L.cashRunOut, detail: `${L.cashRunOutDetail} ${fc.zeroDay.date}. ${L.cashRunOutAction}` });
  } else if (fc.lowDay) {
    out.push({ level: "warn", title: L.dipBelowReserve, detail: `${L.dipDetail} ${fmt(settings.min_reserve)} on ${fc.lowDay.date} (${L.dipLowest} ${fmt(fc.lowest?.balance ?? 0)}).` });
  }
  if (spend.weeklyChangePct !== null && spend.weeklyChangePct > 30) {
    out.push({ level: "warn", title: `${L.spendingAbove} ${Math.round(spend.weeklyChangePct)}${L.spendingAboveSuffix}`, detail: `${fmt(spend.thisWeek)} ${L.spendingDetail} ${fmt(spend.previousAvg)} ${L.spendingWeek}` });
  }
  for (const d of spend.bigDays.slice(0, 2)) {
    out.push({ level: "warn", title: `${L.largePurchase} ${d.date}`, detail: `${fmt(d.amount)} ${L.largePurchaseDetail} ${d.suppliers.join(", ")}, ${L.largePurchaseTimes} ${d.times.toFixed(1)}${L.largePurchaseNormal}` });
  }
  if (spend.topSupplier && spend.topSupplier.sharePct > 40) {
    out.push({ level: "info", title: `${spend.topSupplier.name} ${L.topSupplierTitle} ${Math.round(spend.topSupplier.sharePct)}${L.topSupplierSuffix}`, detail: L.topSupplierDetail });
  }
  return out;
}