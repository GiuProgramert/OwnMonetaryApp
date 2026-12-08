import DeleteAccountForm from "@/components/accounts/delete-form";
import FormContainer from "@/components/form-container";
import { resolveReturnTo } from "@/lib/return-to";
import { getAccountById } from "@/lib/services/accounts";
import { notFound } from "next/navigation";

export default async function DeleteAccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const returnTo = resolveReturnTo((await searchParams).returnTo, "/protected/accounts");
  const account = await getAccountById(id);

  if (!account) {
    notFound();
  }

  return (
    <FormContainer title="Eliminar cuenta" href={returnTo}>
      <DeleteAccountForm initialValues={account} returnTo={returnTo} />
    </FormContainer>
  );
}
