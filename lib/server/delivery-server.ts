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