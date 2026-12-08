"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm, type Resolver } from "react-hook-form";
import toast from "react-hot-toast";
import InvestmentFormFields, {
  type InvestmentFormValues,
} from "@/components/investments/form-fields";
import { Button } from "@/components/ui/button";
import type { Account } from "@/lib/schemas/accounts";
import {
  createInvestment as CreateInvestmentInput,
  investmentSchema,
  type Investment,
} from "@/lib/schemas/investments";
import { updateInvestment } from "@/lib/services/investments.client";
import { revalidateMyDataAndRedirect } from "@/lib/services/revalidate";

interface Props {
  investment: Investment;
  accounts: Account[];
}

export default function EditInvestmentForm({ investment, accounts }: Props) {
  const methods = useForm<InvestmentFormValues>({
    resolver: zodResolver(investmentSchema) as unknown as Resolver<InvestmentFormValues>,
    defaultValues: {
      kind: investment.kind,
      name: investment.name,
      color: investment.color,
      institution: investment.institution ?? "",
      principal: investment.principal ?? undefined,
      annual_rate: investment.annual_rate ?? undefined,
      start_date: investment.start_date ?? "",
      maturity_date: investment.maturity_date ?? "",
      interest_frequency: investment.interest_frequency ?? undefined,
      payout_account_id: investment.payout_account_id ?? "",
    },
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  const onSubmit = async (data: InvestmentFormValues) => {
    try {
      await updateInvestment(investment.account_id, data as CreateInvestmentInput);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo actualizar la inversión"
      );
      return;
    }

    await revalidateMyDataAndRedirect("/protected/investments");
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <InvestmentFormFields accounts={accounts} kindDisabled />
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Guardando..." : "Guardar"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
