import Link from "next/link";
import RecordCard, { type RecordCardField } from "@/components/record-card";
import {
  InvestmentActions,
  InvestmentKindBadge,
  InvestmentStatusBadges,
} from "@/components/investments/investment-info";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/dashboard/format";
import { formatDueDate } from "@/lib/debts/due";
import { formatUnits, signedCurrency } from "@/lib/investments/fund";
import type { Investment } from "@/lib/schemas/investments";
import { getInvestments } from "@/lib/services/investments";
import { formatMovementDate } from "@/lib/movements/datetime";

const RETURN_TO = "/protected/investments";

/** Campos propios de cada tipo (los que cambian entre CDA y fondo). */
export function investmentDetailFields(investment: Investment): RecordCardField[] {
  if (investment.kind === "cda") {
    return [
      { label: "Tasa anual", value: `${investment.annual_rate}%` },
      {
        label: "Vencimiento",
        value: investment.maturity_date ? formatDueDate(investment.maturity_date) : "—",
      },
      {
        label: "Próximo cobro",
        value: investment.next_interest_date ? formatDueDate(investment.next_interest_date) : "—",
      },
    ];
  }

  return [
    { label: "Cuotapartes", value: formatUnits(investment.fund_units ?? 0) },
    {
      label: "Último valor cuota",
      value:
        investment.fund_last_unit_value !== null
          ? `${investment.fund_last_unit_value.toLocaleString("es-PY", { maximumFractionDigits: 6 })}${
              investment.fund_last_unit_value_date
                ? ` (${formatMovementDate(investment.fund_last_unit_value_date)})`
                : ""
            }`
          : "—",
    },
  ];
}

export default async function InvestmentsTable() {
  const investments = await getInvestments();

  return (
    <div className="space-y-2">
      {investments.length === 0 && (
        <p className="text-sm text-muted-foreground">No hay inversiones aún.</p>
      )}

      {investments.length > 0 && (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Valor actual</TableHead>
                  <TableHead>Rendimiento acumulado</TableHead>
                  <TableHead>Detalle</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {investments.map((investment) => (
                  <TableRow key={investment.account_id}>
                    <TableCell className="max-w-56">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          style={{ backgroundColor: investment.color }}
                          className="w-3 h-3 rounded-full shrink-0"
                        />
                        <Link
                          href={`/protected/investments/${investment.account_id}`}
                          className="truncate underline-offset-4 hover:underline"
                        >
                          {investment.name}
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell>
                      <InvestmentKindBadge investment={investment} />
                    </TableCell>
                    <TableCell>{formatCurrency(investment.current_balance)}</TableCell>
                    <TableCell>{signedCurrency(investment.returns_total)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 text-sm">
                        {investmentDetailFields(investment).map((field) => (
                          <span key={field.label}>
                            <span className="text-muted-foreground">{field.label}: </span>
                            {field.value}
                          </span>
                        ))}
                        <div className="flex flex-wrap gap-1">
                          <InvestmentStatusBadges investment={investment} />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <InvestmentActions investment={investment} returnTo={RETURN_TO} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="flex flex-col gap-3 md:hidden">
            {investments.map((investment) => (
              <li key={investment.account_id} className="min-w-0">
                <RecordCard
                  title={
                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        style={{ backgroundColor: investment.color }}
                        className="w-3 h-3 rounded-full shrink-0"
                      />
                      <Link
                        href={`/protected/investments/${investment.account_id}`}
                        className="min-w-0 break-words underline-offset-4 hover:underline"
                      >
                        {investment.name}
                      </Link>
                      <InvestmentKindBadge investment={investment} />
                    </div>
                  }
                  actions={<InvestmentActions investment={investment} returnTo={RETURN_TO} />}
                  fields={[
                    { label: "Valor actual", value: formatCurrency(investment.current_balance) },
                    {
                      label: "Rendimiento acumulado",
                      value: signedCurrency(investment.returns_total),
                    },
                    ...investmentDetailFields(investment),
                    {
                      label: "",
                      value: (
                        <div className="flex flex-wrap gap-1">
                          <InvestmentStatusBadges investment={investment} />
                        </div>
                      ),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
