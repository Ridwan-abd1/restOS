# RestoOS — Requirements

## Currency
- All monetary values STORED in RWF. USD is a display-only conversion.
- Exchange rate (RWF per 1 USD) editable in Settings.
- Global currency toggle in navbar; all pages respect it via `formatMoney`.

## Roles (planned — Supabase Auth + RLS)
- Owner: full access, incl. settings, deletes, profitability.
- Manager: menu, inventory, purchases, loans, kitchen. No deletes of financial records.
- Staff: POS + Kitchen only.
- Driver: Delivery board only (own assigned orders).
- Customer: QR order page only, no login.

## Modules

### POS (staff)
- Add menu items to cart, adjust qty, remove.
- 86'd items unclickable; delayed items show prep time.
- Payment: Cash / Card.
- Loan: type customer name (+ optional phone), one button captures dishes,
  total, date & time automatically from the cart. No separate loan-entry page.
- Bill delivery: WhatsApp / SMS.
- POLISH TODO: force a choice of WhatsApp / SMS / Skip before checkout completes.

### Loans (`/loans`)
- Single page: search (name/phone), sort (newest/oldest/amount), filter (all/unpaid/paid).
- Unpaid = red, Paid = green. Tick to mark paid; reversible.
- Totals: outstanding, collected, count.

### Menu Management
- CRUD items: name, category, price, emoji icon.
- Status: available / delayed / unavailable(86'd).
- Delay minutes: freely editable, NOT forced to 30. Commits on Enter or blur.
- Live countdown while delayed. At 0 → auto-flip to Available and persist,
  so POS / QR / Kitchen all see it as ready without manual confirmation.
- Staff may enter a new delay at any time to restart the countdown.
- Optional recipe mapping to ingredients (drives inventory deduction).

### Kitchen
- 3 columns: New / Cooking / Ready. Column headers pinned; only items scroll.
- Order card shows: order number, type badge (dine-in / takeaway / table-Tx / delivery),
  age, items, PER-ITEM NOTES, total.
- Live refresh (~1s). No blocking loading spinner.
- Actions: Start Cooking → Mark Ready → Complete.

### QR Customer Ordering (`/order/[tableId]`)
- Mobile-first. Unique QR per table; table id is the delivery address.
- Hide 86'd items entirely.
- Show "Ready in ~X min" ONLY when X >= 10. Below 10 min: show nothing.
- Per-item notes ("no salt, extra cheese").
- Order type selector: Dine-in (table Tx) or Takeaway.
- Confirmation screen shows order number + table/pickup.

### QR Admin (`/admin/qr`)
- Set base URL (local IP or deployed domain) + table count.
- Generate & print QR grid.

### Delivery
- Order type `delivery` with: customer_name, customer_phone, delivery_address,
  driver_name, delivery_status (preparing / out_for_delivery / delivered),
  delivered_at.
- Order statuses include `out_for_delivery` and `delivered`.
- Driver board: assigned orders, mark out for delivery / delivered.
- ETA + tracking surfaced to owner dashboard.

### Inventory / Purchases / Suppliers / Recipes
- Ingredients with unit, current_stock, reorder_threshold, cost.
- Recipe mapping deducts stock on order.
- Purchases record supplier, items, total_cost.
- Low-stock alerts on dashboard.

### Dashboard
- Main cards: Revenue, Spending, Net Profit, Orders. NO fake hardcoded trends.
- Smaller trend cards below, computed from real data:
  revenue vs yesterday, orders vs yesterday, profit margin, avg order value.
- Show "—" / "No baseline" when there is no comparison data.

### Settings
- Currency + exchange rate (top card).
- Restaurant name, phone, MoMo number (used in WhatsApp/SMS bills).
- Demo data load / clear.
- Lives LAST inside the Manage dropdown.

## Navigation
- Left-aligned, items immediately right of logo.
- Top level: Dashboard, POS.
- Manage dropdown: Kitchen, Menu, QR Codes, Recipes, Ingredients, Suppliers,
  Purchases, Loans, Settings (last).
- Insights dropdown: Profitability, Analytics.
- Far right: currency toggle.
- Unique keys across all nav items (no duplicate hrefs).

## Non-functional
- Works on phone AND laptop, every page.
- No `setState` synchronously in an effect body (defer via setTimeout 0).
- No hooks inside `.map()` / callbacks — extract child components.
- No `any` types. No dynamic Tailwind class strings (use static maps).
- Multi-device data MUST be shared (Supabase), not localStorage.

## Backlog (post-demo)
- Force WhatsApp/SMS choice at checkout.
- Unified History page (orders, sales, purchases).
- Auth + role guards on every route.
- Global countdown expiry check so delays flip even when Menu page is closed.