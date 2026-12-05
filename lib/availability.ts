export type Audience = "staff" | "customer";

export function statusLabel(status: "available" | "delayed" | "unavailable", audience: Audience): string {
  if (audience === "staff") {
    switch (status) {
      case "available": return "Available";
      case "delayed": return "Delayed";
      case "unavailable": return "86'd";
    }
  }
  // Customer-facing
  switch (status) {
    case "available": return "Available";
    case "delayed": return "Limited availability";
    case "unavailable": return "Currently unavailable";
  }
}

export function statusBadgeColor(status: "available" | "delayed" | "unavailable"): string {
  switch (status) {
    case "available": return "bg-emerald-500/10 text-emerald-400 border-emerald-500/50";
    case "delayed": return "bg-amber-500/10 text-amber-400 border-amber-500/50";
    case "unavailable": return "bg-red-500/10 text-red-400 border-red-500/50";
  }
}

export function prepTimeLabel(minutes?: number): string | null {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function customerUnavailableHint(): string {
  return "Our team can suggest something similar.";
}

export function kitchenStatusAction(status: "available" | "delayed" | "unavailable"): string {
  switch (status) {
    case "available": return "Ready to prep";
    case "delayed": return "Extended prep time";
    case "unavailable": return "Stop prepping — out of stock";
  }
}