import { notFound } from "next/navigation";
import FormContainer from "@/components/form-container";
import CreateInvestmentForm from "@/components/investments/create-form";
import { getAccountById, getAccounts } from "@/lib/services/accounts";

export default async function CreateInvestmentPage({
  searchParams,
}: {
  searchParams: Promise<{ fromAccountId?: string }>;
}) {
  const { fromAccountId } = await searchParams;
  const accounts = await getAccounts();

  if (fromAccountId) {
    const fromAccount = await getAccountById(fromAccountId);

    if (!fromAccount || fromAccount.kind !== "bank") {
      notFound();
    }

    return (
      <FormContainer title="Convertir en inversión" href="/protected/accounts">
        <CreateInvestmentForm accounts={accounts} fromAccount={fromAccount} />
      </FormContainer>
    );
  }

  return (
    <FormContainer title="Nueva inversión" href="/protected/investments">
      <CreateInvestmentForm accounts={accounts} />
    </FormContainer>
  );
}
