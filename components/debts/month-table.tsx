import { CircleDollarSign, Eye } from "lucide-react";
import Link from "next/link";
import MonthStatusBadge from "@/components/debts/month-status-badge";
import RecordCard from "@/components/record-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isCurrentMonth } from "@/lib/budgets/month";
import { formatCurrency } from "@/lib/dashboard/format";
import { formatDueDate } from "@/lib/debts/due";
import { DebtMonthRow, summarizeDebtsMonth } from "@/lib/debts/month";
import { withReturnTo } from "@/lib/return-to";
import { getDebtsMonthStatus } from "@/lib/services/debts";

interface Props {
  month: string;
}

function DebtName({ row }: { row: DebtMonthRow }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div
        style={{ backgroundColor: row.movement_type_color }}
        className="h-3 w-3 shrink-0 rounded-full"
      />
      <span className="truncate">{row.name}</span>
    </div>
  );
}

function installmentLabel(row: DebtMonthRow): string {
  if (row.kind !== "installments" || row.due_installment_number === null) {
    return "—";
  }

  return `${row.due_installment_number}/${row.total_installments}`;
}

function DueCell({ row, showOverdue }: { row: DebtMonthRow; showOverdue: boolean }) {
  const overdue = showOverdue ? row.overdue_count : 0;

  return (
    <div className="flex flex-col">
      <span>{row.due_date ? formatDueDate(row.due_date) : "—"}</span>
      {overdue > 0 && (
        <span className="text-xs font-medium text-red-500">
          {overdue === 1 ? "+1 atrasada" : `+${overdue} atrasadas`}
        </span>
      )}
    </div>
  );
}

function pendingLabel(row: DebtMonthRow): string {
  if (row.pending === 0) {
    return "—";
  }

  return `${row.amount_mode === "variable" ? "≈ " : ""}${formatCurrency(row.pending)}`;
}

function Actions({ row, returnTo }: { row: DebtMonthRow; returnTo: string }) {
  return (
    <>
      <Link
        aria-label="Ver deuda"
        className="flex justify-center items-center rounded-md hover:bg-green-500 hover:text-white transition-colors duration-300 h-10 w-10"
        href={`/protected/debts/${row.debt_id}`}
      >
        <Eye className="h-6 w-6" />
      </Link>
      {row.pending > 0 && !row.finished && (
        <Link
          aria-label="Pagar deuda"
          className="flex justify-center items-center rounded-md hover:bg-emerald-500 hover:text-white transition-colors duration-300 h-10 w-10"
          href={withReturnTo(`/protected/debts/${row.debt_id}/pay`, returnTo)}
        >
          <CircleDollarSign className="h-6 w-6" />
        </Link>
      )}
    </>
  );
}

export default async function DebtsMonthTable({ month }: Props) {
  const { rows } = summarizeDebtsMonth(await getDebtsMonthStatus(month), month);
  const showOverdue = isCurrentMonth(month);
  const returnTo = `/protected/debts?month=${month}`;

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No hay deudas para este mes.</p>;
  }

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Cuota</TableHead>
              <TableHead>Vence</TableHead>
              <TableHead>Pagado en el mes</TableHead>
              <TableHead>Pendiente</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.debt_id}>
                <TableCell className="max-w-56">
                  <DebtName row={row} />
                </TableCell>
                <TableCell>{installmentLabel(row)}</TableCell>
                <TableCell>
                  <DueCell row={row} showOverdue={showOverdue} />
                </TableCell>
                <TableCell>
                  {row.month_paid_amount > 0 ? formatCurrency(row.month_paid_amount) : "—"}
                </TableCell>
                <TableCell>{pendingLabel(row)}</TableCell>
                <TableCell>
                  <MonthStatusBadge state={row.state} />
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Actions row={row} returnTo={returnTo} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <li key={row.debt_id} className="min-w-0">
            <RecordCard
              title={<DebtName row={row} />}
              actions={<Actions row={row} returnTo={returnTo} />}
              fields={[
                ...(row.kind === "installments" && row.due_installment_number !== null
                  ? [{ label: "Cuota", value: installmentLabel(row) }]
                  : []),
                { label: "Vence", value: <DueCell row={row} showOverdue={showOverdue} /> },
                {
                  label: "Pagado en el mes",
                  value:
                    row.month_paid_amount > 0 ? formatCurrency(row.month_paid_amount) : "—",
                },
                { label: "Pendiente", value: pendingLabel(row) },
                { label: "Estado", value: <MonthStatusBadge state={row.state} /> },
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
