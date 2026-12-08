import { notFound } from "next/navigation";
import FormContainer from "@/components/form-container";
import FundOperationForm from "@/components/investments/fund-operation-form";
import { resolveReturnTo } from "@/lib/return-to";
import { getAccounts } from "@/lib/services/accounts";
import { getInvestmentById } from "@/lib/services/investments";

export default async function FundOperationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string; direction?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const returnTo = resolveReturnTo(query.returnTo, `/protected/investments/${id}`);
  const direction = query.direction === "out" ? "out" : "in";
  const [investment, accounts] = await Promise.all([getInvestmentById(id), getAccounts()]);

  if (!investment || investment.kind !== "mutual_fund") {
    notFound();
  }

  return (
    <FormContainer
      title={`${direction === "in" ? "Aportar" : "Retirar"} – ${investment.name}`}
      href={returnTo}
    >
      <FundOperationForm
        // `key` remonta el formulario si se cambia la dirección en la URL (defaults distintos).
        key={direction}
        investment={investment}
        accounts={accounts}
        direction={direction}
        returnTo={returnTo}
      />
    </FormContainer>
  );
}
