// Mocked to remove Supabase dependency and allow compilation for localStorage demo

export const db = () => {
  throw new Error("Supabase DB is disabled. Use localStorage for demo.");
};

export const fail = (msg: string) => {
  throw new Error(msg);
};

// Strictly typed pass-through handler
export const handle = <T extends (...args: unknown[]) => unknown>(fn: T): T => fn;

export const hashPin = (pin: string) => pin; // Mock hash for demo

export const json = (data: unknown, status = 200) => {
  return new Response(JSON.stringify(data), { 
    status, 
    headers: { "Content-Type": "application/json" } 
  });
};

export const makePin = () => Math.floor(1000 + Math.random() * 9000).toString();

export const must = <T>(val: T | null | undefined, msg = "Missing value"): T => {
  if (val == null) throw new Error(msg);
  return val;
};

export const newSalt = () => "mock-salt";

export const applyStatus = (status: string) => status;

export const recomputeEta = () => Date.now() + 15 * 60000;

export const staffGuard = (req: Request) => {
  // Allow all for demo purposes
  return true;
};

// ── Stubs for rider authentication (demo/localStorage mode) ──

/** Check if a phone number is locked due to too many failed attempts */
export const loginLocked = (phone: string): boolean => {
  // In demo mode, never lock
  return false;
};

/** Track login success/failure (no-op in demo mode) */
export const loginResult = (phone: string, success: boolean): void => {
  // No-op in demo mode
};

/** Check if PIN matches the stored hash (demo: just compare to hash directly) */
export const pinMatches = (pin: string, salt: string, hash: string): boolean => {
  // In demo mode, hash is just the plain PIN
  return pin === hash;
};

/** Extract rider ID from request (demo: check Authorization header or cookie) */
export const riderIdFrom = (req: Request): string | null => {
  // Try Authorization header first
  const auth = req.headers.get("Authorization");
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7);
    // Token format: "rider_<id>" in demo mode
    if (token.startsWith("rider_")) {
      return token.slice(6);
    }
  }
  
  // Fallback: check cookie
  const cookies = req.headers.get("Cookie");
  if (cookies) {
    const match = cookies.match(/rider_token=rider_([^;]+)/);
    if (match) return match[1];
  }
  
  return null;
};

/** Sign a rider token (demo: just prefix with "rider_") */
export const signRiderToken = (riderId: string): string => {
  return `rider_${riderId}`;
};