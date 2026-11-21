import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/dashboard/format";
import { summarizeDebtsMonth } from "@/lib/debts/month";
import { getDebtsMonthStatus } from "@/lib/services/debts";

interface Props {
  month: string;
}

export default async function DebtsMonthTotals({ month }: Props) {
  const { total, paid, pending } = summarizeDebtsMonth(await getDebtsMonthStatus(month), month);

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Total del mes</CardTitle>
        </CardHeader>
        <CardContent className="text-xl font-semibold">{formatCurrency(total)}</CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Pagado</CardTitle>
        </CardHeader>
        <CardContent className="text-xl font-semibold text-green-500">
          {formatCurrency(paid)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Pendiente</CardTitle>
        </CardHeader>
        <CardContent
          className={`text-xl font-semibold ${pending > 0 ? "text-red-500" : "text-green-500"}`}
        >
          {formatCurrency(pending)}
        </CardContent>
      </Card>
    </div>
  );
}
