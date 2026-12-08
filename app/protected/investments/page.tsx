import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import InvestmentsTable from "@/components/investments/table";
import InvestmentsTotals from "@/components/investments/totals";
import TableSkeleton from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";

export default function InvestmentsPage() {
  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-3 sm:gap-4">
        <h1 className="text-xl sm:text-2xl font-semibold">Inversiones</h1>
        <Button asChild>
          <Link href="/protected/investments/create">
            <Plus />
            <span>Nueva inversión</span>
          </Link>
        </Button>
      </div>
      <div className="space-y-6">
        <Suspense fallback={null}>
          <InvestmentsTotals />
        </Suspense>
        <div className="p-3 sm:p-4 border rounded-md bg-card">
          <Suspense fallback={<TableSkeleton />}>
            <InvestmentsTable />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
