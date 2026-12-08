import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/dashboard/format";
import { addDaysLocal, dueLabel, dueTone } from "@/lib/debts/due";
import { estimateInterest } from "@/lib/investments/cda";
import { withReturnTo } from "@/lib/return-to";
import { getInvestments } from "@/lib/services/investments";

export default async function UpcomingInterestCard() {
  // Recordatorio: no sigue los filtros de cuenta ni de fecha del dashboard, igual que UpcomingDebtsCard.
  const investments = await getInvestments();
  const cdas = investments.filter((investment) => investment.kind === "cda");

  if (cdas.length === 0) {
    return null;
  }

  const limit = addDaysLocal(7);
  const upcoming = cdas
    .filter(
      (cda) =>
        cda.current_balance > 0 &&
        cda.next_interest_date !== null &&
        cda.next_interest_date <= limit
    )
    .sort((a, b) => (a.next_interest_date ?? "").localeCompare(b.next_interest_date ?? ""));

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <CardTitle>Próximos cobros de intereses</CardTitle>
        <Link
          href="/protected/investments"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Ver inversiones
        </Link>
      </CardHeader>
      <CardContent>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay cobros en los próximos 7 días.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {upcoming.map((cda) => (
              <li
                key={cda.account_id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{cda.name}</p>
                  <p
                    className={
                      dueTone(cda.next_interest_date as string) === "overdue"
                        ? "text-sm font-medium text-red-500"
                        : "text-sm text-muted-foreground"
                    }
                  >
                    ≈ {formatCurrency(estimateInterest(cda))} ·{" "}
                    {dueLabel(cda.next_interest_date as string)}
                  </p>
                </div>
                <Link
                  href={withReturnTo(`/protected/investments/${cda.account_id}/interest`, "/protected")}
                  className="text-sm underline shrink-0"
                >
                  Registrar cobro
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
