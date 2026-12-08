import { notFound } from "next/navigation";
import FormContainer from "@/components/form-container";
import ValuationForm from "@/components/investments/valuation-form";
import { resolveReturnTo } from "@/lib/return-to";
import { getInvestmentById } from "@/lib/services/investments";

export default async function ValuationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const returnTo = resolveReturnTo((await searchParams).returnTo, `/protected/investments/${id}`);
  const investment = await getInvestmentById(id);

  if (!investment || investment.kind !== "mutual_fund") {
    notFound();
  }

  return (
    <FormContainer title={`Actualizar valor – ${investment.name}`} href={returnTo}>
      <ValuationForm investment={investment} returnTo={returnTo} />
    </FormContainer>
  );
}
