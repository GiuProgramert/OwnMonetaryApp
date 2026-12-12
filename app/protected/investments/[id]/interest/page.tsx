import { notFound } from "next/navigation";
import FormContainer from "@/components/form-container";
import InterestPaymentForm from "@/components/investments/interest-payment-form";
import { resolveReturnTo } from "@/lib/return-to";
import { getAccounts } from "@/lib/services/accounts";
import { getInvestmentById } from "@/lib/services/investments";

export default async function InterestPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const returnTo = resolveReturnTo((await searchParams).returnTo, `/protected/investments/${id}`);

  const [investment, accounts] = await Promise.all([
    getInvestmentById(id),
    getAccounts(),
  ]);

  if (!investment || investment.kind !== "cda") {
    notFound();
  }

  return (
    <FormContainer
      title={`Registrar cobro – ${investment.name}`}
      href={returnTo}
    >
      <InterestPaymentForm
        investment={investment}
        accounts={accounts}
        returnTo={returnTo}
      />
    </FormContainer>
  );
}
