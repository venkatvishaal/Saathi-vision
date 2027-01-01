// Reads the two typed answers on the loan page. The limits are those of CheckInput in src/contracts.ts.
import { CheckInput } from "@/contracts";

/** Digits only, with the commas, spaces and rupee sign people type. */
const whole = (typed: string): number | null => {
  const digits = typed.replace(/[₹,\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
};

/** Whole rupees to paise. Null when it is empty, zero, not a number, or too large. */
export function readLoan(typed: string): number | null {
  const rupees = whole(typed);
  return rupees && CheckInput.shape.loanPaise.safeParse(rupees * 100).success ? rupees * 100 : null;
}

export function readMonths(typed: string): number | null {
  const months = whole(typed);
  return CheckInput.shape.loanMonths.safeParse(months).data ?? null;
}
