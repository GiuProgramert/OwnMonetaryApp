import CreateTransferForm from "@/components/transfers/create-form";
import FormContainer from "@/components/form-container";
import { resolveReturnTo } from "@/lib/return-to";
import { getAccounts } from "@/lib/services/accounts";

export default async function CreateTransferPage({
  searchParams,
}: {
  searchParams: Promise<{
    fromAccountId?: string;
    toAccountId?: string;
    amount?: string;
    description?: string;
    returnTo?: string;
  }>;
}) {
  const params = await searchParams;
  const accounts = await getAccounts();
  const returnTo = resolveReturnTo(params.returnTo, "/protected/movements");

  // Valores iniciales opcionales (p. ej. "Registrar vencimiento" de un CDA). Solo se aceptan
  // ids de cuentas del usuario y un monto entero positivo.
  const accountIds = new Set(accounts.map((account) => account.id));
  const amount = Number(params.amount);
  const initialValues = {
    from_account_id:
      params.fromAccountId && accountIds.has(params.fromAccountId) ? params.fromAccountId : undefined,
    to_account_id:
      params.toAccountId && accountIds.has(params.toAccountId) ? params.toAccountId : undefined,
    amount: Number.isInteger(amount) && amount > 0 ? amount : undefined,
    description: params.description ? params.description.slice(0, 255) : undefined,
  };

  return (
    <FormContainer title="Nueva transferencia" href={returnTo}>
      <CreateTransferForm accounts={accounts} initialValues={initialValues} returnTo={returnTo} />
    </FormContainer>
  );
}
