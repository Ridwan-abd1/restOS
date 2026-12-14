/**
 * Loans layer — scoped per branch.
 */
import { scopedKey } from "./branches/store";

export interface LoanItem {
  name: string;
  quantity: number;
  price: number;
}

export interface Loan {
  id: string;
  order_number: number;
  customer_name: string;
  customer_phone: string;
  items: LoanItem[];
  total: number;
  loan_date: string; // ISO — auto-captured
  is_paid: boolean;
  paid_date: string | null;
}

const LOANS_KEY = "loans";

export function getLoans(): Loan[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(scopedKey(LOANS_KEY));
    return raw ? (JSON.parse(raw) as Loan[]) : [];
  } catch {
    return [];
  }
}

function persist(loans: Loan[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(scopedKey(LOANS_KEY), JSON.stringify(loans));
  } catch {
    /* ignore */
  }
}

/** Records a new loan. Dishes, total, date & time come from the caller (the POS cart). */
export function addLoan(
  loan: Omit<Loan, "id" | "loan_date" | "is_paid" | "paid_date">
): Loan {
  const full: Loan = {
    ...loan,
    id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    loan_date: new Date().toISOString(),
    is_paid: false,
    paid_date: null,
  };
  const loans = getLoans();
  loans.unshift(full); // newest first
  persist(loans);
  return full;
}

export function markLoanPaid(id: string): void {
  persist(
    getLoans().map((l) =>
      l.id === id ? { ...l, is_paid: true, paid_date: new Date().toISOString() } : l
    )
  );
}

export function markLoanUnpaid(id: string): void {
  persist(
    getLoans().map((l) =>
      l.id === id ? { ...l, is_paid: false, paid_date: null } : l
    )
  );
}