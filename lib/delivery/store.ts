// =====================================================================
// Delivery pricing config persistence (localStorage, scoped per branch)
// =====================================================================
import { scopedKey } from "@/lib/branches/store";
import { DEFAULT_DELIVERY_CONFIG, type DeliveryPricingConfig } from "./pricing";

const DELIVERY_CONFIG_KEY = "deliveryPricingConfig";

/**
 * Get the saved delivery pricing config.
 * Falls back to DEFAULT_DELIVERY_CONFIG if never configured.
 * Merges with defaults so new fields added later don't break old saves.
 */
export function getDeliveryConfig(): DeliveryPricingConfig {
  if (typeof window === "undefined") return DEFAULT_DELIVERY_CONFIG;
  const raw = localStorage.getItem(scopedKey(DELIVERY_CONFIG_KEY));
  if (!raw) return DEFAULT_DELIVERY_CONFIG;
  try {
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_DELIVERY_CONFIG, ...parsed };
  } catch {
    return DEFAULT_DELIVERY_CONFIG;
  }
}

/** Save the delivery pricing config for the current branch. */
export function saveDeliveryConfig(config: DeliveryPricingConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(scopedKey(DELIVERY_CONFIG_KEY), JSON.stringify(config));
}