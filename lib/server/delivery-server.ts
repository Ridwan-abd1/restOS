// Mocked Supabase-like client for localStorage demo build.
// Resolves to `unknown` to satisfy strict type casts in routes.

interface MockQueryBuilder {
  select: (...args: unknown[]) => MockQueryBuilder;
  insert: (data: unknown) => MockQueryBuilder;
  update: (data: unknown) => MockQueryBuilder;
  delete: () => MockQueryBuilder;
  eq: (col: string, val: unknown) => MockQueryBuilder;
  in: (col: string, vals: unknown[]) => MockQueryBuilder;
  gte: (col: string, val: unknown) => MockQueryBuilder;
  lte: (col: string, val: unknown) => MockQueryBuilder;
  order: (col: string, opts?: unknown) => MockQueryBuilder;
  limit: (n: number) => MockQueryBuilder;
  single: () => Promise<unknown>;
  maybeSingle: () => Promise<unknown>;
  then: <R>(resolve: (value: R) => void, reject?: (err: unknown) => void) => void;
}

const makeChain = (): MockQueryBuilder => {
  const chain: MockQueryBuilder = {
    select: () => chain,
    insert: () => chain,
    update: () => chain,
    delete: () => chain,
    eq: () => chain,
    in: () => chain,
    gte: () => chain,
    lte: () => chain,
    order: () => chain,
    limit: () => chain,
    single: () => Promise.resolve(null),
    maybeSingle: () => Promise.resolve(null),
    // Thenable: resolves to null. Routes that `await` this get `null`.
    then: (resolve) => resolve(null as unknown),
  };
  return chain;
};

interface MockDB { from: (table: string) => MockQueryBuilder; }
export const db = (): MockDB => ({ from: () => makeChain() });

// Accept 1 or 2 args to satisfy all route calls (fixes "Expected 1 arg" errors)
export const fail = (msg: string, status: number = 400): Response =>
  new Response(JSON.stringify({ error: msg }), { status, headers: { "Content-Type": "application/json" } });

// Accept ANY return type (Response, true, void) to satisfy `handle` signature
export const handle = async (fn: () => Promise<unknown>): Promise<Response> => {
  try {
    const res = await fn();
    if (res instanceof Response) return res;
    return new Response("OK", { status: 200 });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Server Error";
    return fail(message, 500);
  }
};

export const hashPin = (pin: string) => pin;
export const json = (data: unknown, status: number = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
export const makePin = () => Math.floor(1000 + Math.random() * 9000).toString();

export const must = <T>(val: T | null | undefined, msg = "Missing"): T => {
  if (val == null) throw new Error(msg);
  return val;
};

export const newSalt = () => "mock";
export const applyStatus = async (_id: string, _status: string) => ({ data: null, error: null });
export const recomputeEta = async (_id: string) => Date.now() + 900000;
export const staffGuard = (_req: Request): Response | true => true;
export const loginLocked = (_phone: string): boolean => false;
export const loginResult = (_phone: string, _success: boolean): void => {};
export const pinMatches = (_pin: string, _salt: string, _hash: string): boolean => true;
export const riderIdFrom = (_req: Request): string | null => "demo";
export const signRiderToken = (id: string): string => `tok_${id}`;