// Mocked Supabase-like client for localStorage demo build.

interface MockQueryResult {
  data: unknown;
  error: unknown;
}

interface MockChain {
  select: (...args: unknown[]) => MockChain;
  insert: (data: unknown) => MockChain;
  update: (data: unknown) => MockChain;
  delete: () => MockChain;
  eq: (col: string, val: unknown) => MockChain;
  in: (col: string, vals: unknown[]) => MockChain;
  gte: (col: string, val: unknown) => MockChain;
  lte: (col: string, val: unknown) => MockChain;
  order: (col: string, opts?: unknown) => MockChain;
  limit: (n: number) => MockChain;
  single: () => Promise<MockQueryResult>;
  maybeSingle: () => Promise<MockQueryResult>;
}

const makeChain = (): MockChain => {
  const chain: MockChain = {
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
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  };
  return chain;
};

interface MockDB {
  from: (table: string) => MockChain;
}

export const db = (): MockDB => ({ from: () => makeChain() });

export const fail = (msg: string, status: number = 400): Response =>
  new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const handle = async (
  fn: () => Promise<Response | true | void>
): Promise<Response> => {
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
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const makePin = () => Math.floor(1000 + Math.random() * 9000).toString();

// Returns `unknown` so that route casts like `must(...) as Delivery[]` are perfectly valid
export const must = (val: unknown, msg = "Missing"): unknown => {
  if (val == null) throw new Error(msg);
  return val;
};

export const newSalt = () => "mock-salt";

export const applyStatus = async (_id: string, _status: unknown) => ({ data: null, error: null });
export const recomputeEta = async (_id: string) => Date.now() + 15 * 60000;
export const staffGuard = (_req: Request): true => true;

export const loginLocked = (_phone: string): boolean => false;
export const loginResult = (_phone: string, _ok: boolean): void => {};
export const pinMatches = (_pin: string, _salt: string, _hash: string): boolean => true;
export const riderIdFrom = (_req: Request): string => "demo-rider-id";
export const signRiderToken = (id: string): string => `tok_${id}`;