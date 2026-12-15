// Mocked Supabase-like client for localStorage demo build
const mockChain = (): any => ({
  select: () => mockChain(),
  insert: () => mockChain(),
  update: () => mockChain(),
  delete: () => mockChain(),
  eq: () => mockChain(),
  in: () => mockChain(),
  gte: () => mockChain(),
  lte: () => mockChain(),
  order: () => mockChain(),
  limit: () => mockChain(),
  single: () => Promise.resolve({ data: null, error: null }),
  maybeSingle: () => Promise.resolve({ data: null, error: null }),
  then: (resolve: any) => resolve({ data: null, error: null }),
});

export const db = (): any => ({ from: () => mockChain() });

export const fail = (msg: string, status = 400): Response => {
  return new Response(JSON.stringify({ error: msg }), { status, headers: { "Content-Type": "application/json" } });
};

export const handle = async (fn: () => Promise<Response>): Promise<Response> => {
  try { return await fn(); } catch (e: any) { return fail(e.message || "Server Error", 500); }
};

export const hashPin = (pin: string) => pin;
export const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
export const makePin = () => Math.floor(1000 + Math.random() * 9000).toString();
export const must = <T>(val: T | null | undefined, msg = "Missing"): T => { if (val == null) throw new Error(msg); return val; };
export const newSalt = () => "mock";

// Updated signatures to match route usage
export const applyStatus = async (id: string, status: string) => ({ data: null, error: null });
export const recomputeEta = async (id: string) => Date.now() + 900000;
export const staffGuard = (req: Request) => true;

// Rider auth stubs
export const loginLocked = () => false;
export const loginResult = () => {};
export const pinMatches = () => true;
export const riderIdFrom = () => "demo";
export const signRiderToken = (id: string) => `tok_${id}`;