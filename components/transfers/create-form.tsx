"use client";

import { Button } from "@/components/ui/button";
import { nowForInput } from "@/lib/movements/datetime";
import TransferFormFields from "@/components/transfers/transfer-form-fields";
import { transferSchema, createTransfer as CreateTransferInput } from "@/lib/schemas/transfers";
import { Account } from "@/lib/schemas/accounts";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { createTransfer } from "@/lib/services/transfers.client";
import { revalidateMyDataAndRedirect } from "@/lib/services/revalidate";
import toast from "react-hot-toast";

interface Props {
  accounts: Pick<Account, "id" | "name" | "color">[];
  initialValues?: Partial<Pick<CreateTransferInput, "from_account_id" | "to_account_id" | "amount" | "description">>;
  /** A dónde vuelve después de crear; por defecto, movimientos. */
  returnTo?: string;
}

export default function CreateTransferForm({
  accounts,
  initialValues,
  returnTo = "/protected/movements",
}: Props) {
  const methods = useForm<CreateTransferInput>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      date: nowForInput(),
      description: initialValues?.description ?? "",
      amount: initialValues?.amount ?? 0,
      from_account_id: initialValues?.from_account_id ?? "",
      to_account_id: initialValues?.to_account_id ?? "",
    },
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  const onSubmit = async (data: CreateTransferInput) => {
    try {
      await createTransfer(data);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo crear la transferencia"
      );
      return;
    }

    await revalidateMyDataAndRedirect(returnTo);
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <TransferFormFields accounts={accounts} />
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creando..." : "Crear"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
