import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import DebtsMonthTable from "@/components/debts/month-table";
import DebtsMonthTotals from "@/components/debts/month-totals";
import DebtsTable from "@/components/debts/table";
import MonthFilter from "@/components/month-filter";
import TableSkeleton from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";
import { getMonthLabel, resolveMonth } from "@/lib/budgets/month";

export default async function DebtsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const rawParams = await searchParams;
  const month = resolveMonth({ month: rawParams.month });

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-3 sm:gap-4">
        <h1 className="text-xl sm:text-2xl font-semibold">Deudas</h1>
        <Button asChild>
          <Link href="/protected/debts/create">
            <Plus />
            <span>Nueva</span>
          </Link>
        </Button>
      </div>
      <div className="space-y-6">
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Deudas de {getMonthLabel(month)}</h2>
          <MonthFilter month={month} />
          <Suspense fallback={null}>
            <DebtsMonthTotals month={month} />
          </Suspense>
          <div className="p-3 sm:p-4 border rounded-md bg-card">
            <Suspense key={month} fallback={<TableSkeleton columns={7} />}>
              <DebtsMonthTable month={month} />
            </Suspense>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Todas las deudas</h2>
          <div className="p-3 sm:p-4 border rounded-md bg-card">
            <Suspense fallback={<TableSkeleton columns={8} />}>
              <DebtsTable />
            </Suspense>
          </div>
        </section>
      </div>
    </div>
  );
}
