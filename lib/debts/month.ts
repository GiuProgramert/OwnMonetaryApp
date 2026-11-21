import { isCurrentMonth } from "@/lib/budgets/month";
import { daysUntil } from "@/lib/debts/due";
import type { DebtMonthStatus } from "@/lib/schemas/debts";

export type DebtMonthState = "paid" | "pending" | "overdue";

export type DebtMonthRow = DebtMonthStatus & {
  /** Lo que falta pagar de esta deuda en el mes (estimado si el monto es variable). */
  pending: number;
  state: DebtMonthState;
};

export type DebtsMonthSummary = {
  rows: DebtMonthRow[];
  paid: number;
  pending: number;
  total: number;
};

/**
 * Pendiente y estado de cada deuda del mes, más los totales.
 *
 * Los atrasos de meses anteriores (`overdue_count`) solo suman en el mes actual: en un mes pasado
 * ya figuran en el mes en que vencieron, y en uno futuro todavía no se sabe si se van a pagar.
 *
 * Sumar en JS es correcto: las filas ya vienen agregadas por `get_debts_month_status` (una por
 * deuda), no son filas crudas de `movements`.
 */
export function summarizeDebtsMonth(
  statuses: DebtMonthStatus[],
  month: string
): DebtsMonthSummary {
  const current = isCurrentMonth(month);

  const rows = statuses.map((status): DebtMonthRow => {
    const dueUnpaid = status.due_date !== null && !status.due_paid;
    const overdueCount = current ? status.overdue_count : 0;
    const pending = (dueUnpaid ? status.amount : 0) + overdueCount * status.amount;

    let state: DebtMonthState = "paid";

    if (pending > 0) {
      const dueDatePassed = dueUnpaid && daysUntil(status.due_date as string) < 0;
      state = overdueCount > 0 || dueDatePassed ? "overdue" : "pending";
    }

    return { ...status, pending, state };
  });

  const paid = rows.reduce((sum, row) => sum + row.month_paid_amount, 0);
  const pending = rows.reduce((sum, row) => sum + row.pending, 0);

  return { rows, paid, pending, total: paid + pending };
}

export const debtMonthStateLabels: Record<DebtMonthState, string> = {
  paid: "Pagada",
  pending: "Pendiente",
  overdue: "Vencida",
};
