import EditAccountForm from "@/components/accounts/edit.form";
import FormContainer from "@/components/form-container";
import { getAccountById } from "@/lib/services/accounts";
import { notFound, redirect } from "next/navigation";

export default async function EditAccountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const account = await getAccountById(id);

  if (!account) {
    notFound();
  }

  // El formulario de cuentas nunca edita una inversión (ni le marca `is_primary`).
  if (account.kind !== "bank") {
    redirect(`/protected/investments/edit/${id}`);
  }

  return (
    <FormContainer title="Editar cuenta" href="/protected/accounts">
      <EditAccountForm initialValues={account} />
    </FormContainer>
  );
}
