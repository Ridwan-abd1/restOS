export type DeliveryStatus = "pending" | "assigned" | "picked_up" | "delivered" | "cancelled";

export const ACTIVE_STATUSES: DeliveryStatus[] = ["pending", "assigned", "picked_up"];
export const VEHICLES = ["motorbike", "bicycle", "scooter", "car"] as const;

/** Kigali city centre: the default restaurant location until the owner sets the real one. */
export const DEFAULT_RESTAURANT = { lat: -1.9441, lng: 30.0619 };

export interface Rider {
  id: string;
  name: string;
  phone: string;
  plate: string;
  vehicle: string;
  active: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface DeliveryItem {
  name: string;
  quantity: number;
}

export interface Delivery {
  id: string;
  track_token: string;
  local_order_id: string | null;
  order_number: number | null;
  customer_name: string;
  customer_phone: string;
  address: string;
  dest_lat: number;
  dest_lng: number;
  pickup_lat: number;
  pickup_lng: number;
  distance_m: number;
  items: DeliveryItem[];
  total: number;
  delivery_fee: number;
  prep_minutes: number;
  status: DeliveryStatus;
  rider_id: string | null;
  created_at: string;
  assigned_at: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  last_lat: number | null;
  last_lng: number | null;
  last_speed: number | null;
  last_heading: number | null;
  last_battery: number | null;
  last_charging: boolean | null;
  last_ping_at: string | null;
  last_interval_s: number | null;
  eta_at: string | null;
  eta_remaining_m: number | null;
  eta_phase: string | null;
  eta_promised_at: string | null;
  last_snapshot_at: string | null;
  battery_start: number | null;
  battery_end: number | null;
  battery_min: number | null;
  ping_count: number;
  bytes_sent: number;
  path_m: number;
  speedup: number;
  simulated: boolean;
  is_demo: boolean;
}

/** What the staff screen receives. */
export interface LiveView {
  server_now: number;
  riders: Rider[];
  active: Delivery[];
  recent: Delivery[];
}

/** What the rider's phone receives (no tracking token, no other customers). */
export interface RiderDelivery {
  id: string;
  order_number: number | null;
  customer_name: string;
  customer_phone: string;
  address: string;
  dest_lat: number;
  dest_lng: number;
  pickup_lat: number;
  pickup_lng: number;
  items: DeliveryItem[];
  total: number;
  status: DeliveryStatus;
  ready_at: string | null;
  prep_minutes: number;
  created_at: string;
  eta_at: string | null;
  speedup: number;
}

export interface RiderMe {
  rider: { id: string; name: string; phone: string; plate: string; vehicle: string };
  active: RiderDelivery[];
  today: { delivered: number; km: number };
}

/** What a customer's tracking page receives. */
export interface TrackView {
  server_now: number;
  status: DeliveryStatus;
  order_number: number | null;
  customer_first_name: string;
  address: string;
  dest: { lat: number; lng: number };
  restaurant: { lat: number; lng: number };
  items: DeliveryItem[];
  total: number;
  delivery_fee: number;
  rider: { first_name: string; plate: string; vehicle: string; phone: string } | null;
  /** only while the rider is on the way */
  rider_pos: { lat: number; lng: number; speed: number; heading: number; age_s: number; interval_s: number } | null;
  eta_at: string | null;
  eta_phase: string | null;
  timeline: {
    created_at: string;
    assigned_at: string | null;
    ready_at: string | null;
    picked_up_at: string | null;
    delivered_at: string | null;
  };
}

/** One GPS report, with short keys to save mobile data. */
export interface PingWire {
  t: number; // time, epoch ms
  la: number;
  ln: number;
  ac?: number; // GPS accuracy, m
  sp?: number; // speed, m/s
  hd?: number; // heading, degrees
  b?: number; // battery 0-100
  c?: boolean; // charging
  n?: string; // network type
  i?: number; // interval the rider used (seconds)
  s?: boolean; // simulated
}

/** Digits only, with Rwanda's +250 added: 078... / +25078... / 25078... all become 25078... */
export function normalizePhone(raw: string): string {
  const d = (raw || "").replace(/\D/g, "");
  if (d.startsWith("250")) return d;
  if (d.startsWith("0") && d.length === 10) return "250" + d.slice(1);
  if (d.length === 9) return "250" + d;
  return d;
}

export function firstName(full: string): string {
  return (full || "").trim().split(/\s+/)[0] || "";
}
