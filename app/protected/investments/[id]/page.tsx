import { notFound } from "next/navigation";
import FormContainer from "@/components/form-container";
import FundOperationsList from "@/components/investments/fund-operations-list";
import {
  InvestmentActions,
  InvestmentKindBadge,
  InvestmentStatusBadges,
} from "@/components/investments/investment-info";
import ReturnsList from "@/components/investments/returns-list";
import { investmentDetailFields } from "@/components/investments/table";
import { formatCurrency } from "@/lib/dashboard/format";
import { frequencyLabel } from "@/lib/investments/kind";
import { signedCurrency } from "@/lib/investments/fund";
import { getInvestmentById, getInvestmentMovements } from "@/lib/services/investments";

export default async function InvestmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const investment = await getInvestmentById(id);

  if (!investment) {
    notFound();
  }

  const { returns, operations } = await getInvestmentMovements(id, investment.kind);
  const fields = [
    { label: "Valor actual", value: formatCurrency(investment.current_balance) },
    { label: "Rendimiento acumulado", value: signedCurrency(investment.returns_total) },
    ...(investment.kind === "cda"
      ? [
          { label: "Capital", value: formatCurrency(investment.principal ?? 0) },
          ...(investment.interest_frequency
            ? [{ label: "Frecuencia de pago", value: frequencyLabel(investment.interest_frequency) }]
            : []),
          ...(investment.institution
            ? [{ label: "Entidad", value: investment.institution }]
            : []),
          ...(investment.payout_account_name
            ? [{ label: "Cuenta de cobro", value: investment.payout_account_name }]
            : []),
        ]
      : []),
    ...investmentDetailFields(investment),
  ];

  return (
    <FormContainer title={investment.name} href="/protected/investments" wide>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <InvestmentKindBadge investment={investment} />
          <InvestmentStatusBadges investment={investment} />
          <div className="flex gap-1 ml-auto">
            <InvestmentActions
              investment={investment}
              returnTo={`/protected/investments/${id}`}
              showDetail={false}
            />
          </div>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          {fields.map((field) => (
            <div key={field.label} className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{field.label}</dt>
              <dd className="font-medium">{field.value}</dd>
            </div>
          ))}
        </dl>

        {investment.kind === "mutual_fund" && (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Aportes y retiros</h2>
            <FundOperationsList fundId={id} operations={operations} />
          </section>
        )}

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">
            {investment.kind === "cda" ? "Cobros de intereses" : "Ajustes de valor"}
          </h2>
          <ReturnsList
            movements={returns}
            showUnitValue={investment.kind === "mutual_fund"}
            emptyMessage={
              investment.kind === "cda"
                ? "No hay cobros registrados aún."
                : "No hay ajustes de valor aún."
            }
          />
        </section>
      </div>
    </FormContainer>
  );
}
