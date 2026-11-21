import { Badge } from "@/components/ui/badge";
import { debtMonthStateLabels, DebtMonthState } from "@/lib/debts/month";

const variants: Record<DebtMonthState, "secondary" | "outline" | "destructive"> = {
  paid: "secondary",
  pending: "outline",
  overdue: "destructive",
};

export default function MonthStatusBadge({ state }: { state: DebtMonthState }) {
  return <Badge variant={variants[state]}>{debtMonthStateLabels[state]}</Badge>;
}
