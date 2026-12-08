import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/dashboard/format";
import { signedCurrency } from "@/lib/investments/fund";
import { getInvestments } from "@/lib/services/investments";

export default async function InvestmentsTotals() {
  const investments = await getInvestments();
  const invested = investments.reduce((sum, investment) => sum + investment.current_balance, 0);
  const returns = investments.reduce((sum, investment) => sum + investment.returns_total, 0);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Total invertido</CardTitle>
        </CardHeader>
        <CardContent className="text-xl font-semibold">{formatCurrency(invested)}</CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Rendimiento acumulado</CardTitle>
        </CardHeader>
        <CardContent className="text-xl font-semibold">{signedCurrency(returns)}</CardContent>
      </Card>
    </div>
  );
}
