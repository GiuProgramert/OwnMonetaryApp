import Link from "next/link";
import MonthStatusBadge from "@/components/debts/month-status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getMonthLabel, resolveMonth } from "@/lib/budgets/month";
import { formatCurrency } from "@/lib/dashboard/format";
import { summarizeDebtsMonth } from "@/lib/debts/month";
import { withReturnTo } from "@/lib/return-to";
import { getDebtsMonthStatus } from "@/lib/services/debts";

export default async function MonthDebtsCard() {
  // Siempre el mes calendario actual: no sigue los filtros de cuenta ni de fecha del dashboard,
  // igual que BudgetsCard y UpcomingDebtsCard.
  const month = resolveMonth({});
  const { rows, paid, pending, total } = summarizeDebtsMonth(
    await getDebtsMonthStatus(month),
    month
  );
  const percentage = total > 0 ? Math.round((paid / total) * 100) : 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>Deudas del mes</CardTitle>
          <p className="text-sm text-muted-foreground">
            {getMonthLabel(month)}
            {rows.length > 0 &&
              ` · ${formatCurrency(paid)} pagado de ${formatCurrency(total)}`}
          </p>
        </div>
        <Link
          href="/protected/debts"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Ver todas
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay deudas para este mes.</p>
        ) : (
          <>
            <div className="space-y-1">
              <Progress value={percentage} aria-label="Pagado del mes" />
              <p className="text-xs text-muted-foreground">
                {pending > 0 ? `Pendiente: ${formatCurrency(pending)}` : "Todo pagado"}
              </p>
            </div>
            <ul className="flex flex-col gap-3">
              {rows.map((row) => (
                <li
                  key={row.debt_id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {row.pending > 0
                        ? `${row.amount_mode === "variable" ? "≈ " : ""}${formatCurrency(row.pending)}`
                        : formatCurrency(row.month_paid_amount)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <MonthStatusBadge state={row.state} />
                    {row.pending > 0 && !row.finished && (
                      <Link
                        href={withReturnTo(`/protected/debts/${row.debt_id}/pay`, "/protected")}
                        className="text-sm underline"
                      >
                        Pagar
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
