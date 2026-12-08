import { notFound } from "next/navigation";
import FormContainer from "@/components/form-container";
import EditInvestmentForm from "@/components/investments/edit-form";
import { getAccounts } from "@/lib/services/accounts";
import { getInvestmentById } from "@/lib/services/investments";

export default async function EditInvestmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [investment, accounts] = await Promise.all([getInvestmentById(id), getAccounts()]);

  if (!investment) {
    notFound();
  }

  return (
    <FormContainer title="Editar inversión" href="/protected/investments">
      <EditInvestmentForm investment={investment} accounts={accounts} />
    </FormContainer>
  );
}
