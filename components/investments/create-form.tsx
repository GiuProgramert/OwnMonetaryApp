"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm, type Resolver } from "react-hook-form";
import toast from "react-hot-toast";
import InvestmentFormFields, {
  type InvestmentFormValues,
} from "@/components/investments/form-fields";
import { Button } from "@/components/ui/button";
import { todayInAppTimeZone } from "@/lib/dashboard/date-range";
import type { Account } from "@/lib/schemas/accounts";
import { createInvestment as CreateInvestmentInput, investmentSchema } from "@/lib/schemas/investments";
import { createInvestment } from "@/lib/services/investments.client";
import { revalidateMyDataAndRedirect } from "@/lib/services/revalidate";

interface Props {
  accounts: Account[];
  /** Cuenta bancaria que se convierte en inversión; sin ella se crea una nueva. */
  fromAccount?: Account;
}

export default function CreateInvestmentForm({ accounts, fromAccount }: Props) {
  const isConversion = Boolean(fromAccount);

  // Al convertir no hay cuenta de origen: el saldo ya está en la cuenta. Con un CDA nuevo la
  // exige el formulario (el schema también se usa al editar y al convertir).
  const resolver: Resolver<InvestmentFormValues> = async (values, context, options) => {
    const result = await (
      zodResolver(investmentSchema) as unknown as Resolver<InvestmentFormValues>
    )(values, context, options);

    if (!isConversion && values.kind === "cda" && !values.funding_account_id) {
      return {
        values: {},
        errors: {
          ...result.errors,
          funding_account_id: {
            type: "required",
            message: "Elegí de qué cuenta sale el capital",
          },
        },
      };
    }

    return result;
  };

  const methods = useForm<InvestmentFormValues>({
    resolver,
    defaultValues: {
      kind: "cda",
      name: fromAccount?.name ?? "",
      color: fromAccount?.color ?? "#000000",
      institution: "",
      principal: fromAccount ? Math.max(fromAccount.current_balance, 0) : 0,
      start_date: todayInAppTimeZone(),
      maturity_date: "",
      interest_frequency: "monthly",
      payout_account_id: "",
      funding_account_id: "",
    },
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  const onSubmit = async (data: InvestmentFormValues) => {
    try {
      await createInvestment(data as CreateInvestmentInput, fromAccount?.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo crear la inversión");
      return;
    }

    await revalidateMyDataAndRedirect("/protected/investments");
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <InvestmentFormFields accounts={accounts} showFundingAccount={!isConversion} />
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Guardando..." : isConversion ? "Convertir" : "Crear"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
