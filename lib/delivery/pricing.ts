// =====================================================================
// Delivery pricing engine — PURE. No React, no storage, no side effects.
// Everything is in RWF. Admin tweaks the config in Settings later.
// =====================================================================

export interface DeliveryPricingConfig {
  // Fuel economics
  fuelPricePerLiter: number;      // RWF per liter
  bikeKmPerLiter: number;         // moto fuel efficiency (km per liter)

  // Rider economics
  riderHourlyExpectation: number; // RWF/hour a rider expects to earn
  avgSpeedKmh: number;            // average city speed (learned later)
  riderProfitPerTrip: number;     // base profit riders expect per trip

  // Customer pricing
  addProfitOnDelivery: boolean;   // does the restaurant add a margin?
  profitType: "fixed" | "percent";
  profitValue: number;            // fixed RWF  OR  percent (e.g. 20)

  // Road factor: straight-line distance → approximate road distance
  roadFactor: number;             // ~1.3 for city streets
}

// Sensible Kigali starting defaults. Admin can override in Settings.
export const DEFAULT_DELIVERY_CONFIG: DeliveryPricingConfig = {
  fuelPricePerLiter: 1400,
  bikeKmPerLiter: 35,
  riderHourlyExpectation: 2500,
  avgSpeedKmh: 25,
  riderProfitPerTrip: 500,
  addProfitOnDelivery: true,
  profitType: "fixed",
  profitValue: 500,
  roadFactor: 1.3,
};

/** Fuel cost to run the bike for 1 km (RWF). */
export function fuelCostPerKm(config: DeliveryPricingConfig): number {
  return config.fuelPricePerLiter / config.bikeKmPerLiter;
}

export interface RiderCostBreakdown {
  roadKm: number;
  fuelCost: number;
  timeCost: number;
  riderProfit: number;
  suggestedFee: number;   // rounded to nearest 100 RWF
  suggestedMin: number;   // low end of negotiation range
  suggestedMax: number;   // high end of negotiation range
}

/**
 * What it is fair to pay the street rider for this distance.
 * This is the number staff negotiate from — not a guess.
 */
export function calculateRiderCost(
  distanceKm: number,
  config: DeliveryPricingConfig
): RiderCostBreakdown {
  const roadKm = distanceKm * config.roadFactor;
  const fuel = roadKm * fuelCostPerKm(config);
  const timeHours = roadKm / config.avgSpeedKmh;
  const timeCost = timeHours * config.riderHourlyExpectation;
  const raw = fuel + timeCost + config.riderProfitPerTrip;

  return {
    roadKm: round(roadKm),
    fuelCost: round(fuel),
    timeCost: round(timeCost),
    riderProfit: config.riderProfitPerTrip,
    suggestedFee: roundToNearest(raw, 100),
    suggestedMin: roundToNearest(raw * 0.9, 100),
    suggestedMax: roundToNearest(raw * 1.2, 100),
  };
}

/**
 * What the CUSTOMER pays. Uses the restaurant's profit choice:
 *   profit OFF  → pass the rider cost through (break-even)
 *   profit ON   → rider cost + fixed amount OR + percentage
 */
export function calculateCustomerFee(
  riderCost: number,
  config: DeliveryPricingConfig
): number {
  if (!config.addProfitOnDelivery) return roundToNearest(riderCost, 100);
  if (config.profitType === "percent") {
    return roundToNearest(riderCost * (1 + config.profitValue / 100), 100);
  }
  return roundToNearest(riderCost + config.profitValue, 100);
}

/**
 * Estimated delivery time in minutes, shown to the customer.
 * ETA = prep time + travel time + a small buffer.
 */
export function estimateEtaMinutes(
  distanceKm: number,
  prepMinutes: number,
  config: DeliveryPricingConfig
): number {
  const roadKm = distanceKm * config.roadFactor;
  const travelMinutes = (roadKm / config.avgSpeedKmh) * 60;
  const buffer = 5;
  return Math.round(prepMinutes + travelMinutes + buffer);
}

// ---------- helpers ----------
const round = (n: number): number => Math.round(n);
const roundToNearest = (n: number, nearest: number): number =>
  Math.round(n / nearest) * nearest;