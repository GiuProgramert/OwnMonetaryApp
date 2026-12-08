"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import AccountSelect from "@/components/account-select";
import AmountInput from "@/components/amount-input";
import DateTimePicker from "@/components/date-time-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { estimateInterest } from "@/lib/investments/cda";
import { nowForInput } from "@/lib/movements/datetime";
import type { Account } from "@/lib/schemas/accounts";
import {
  cdaInterestPaymentSchema,
  type createCdaInterestPayment,
  type Investment,
} from "@/lib/schemas/investments";
import { createCdaInterestPayment as saveInterestPayment } from "@/lib/services/investments.client";
import { revalidateMyDataAndRedirect } from "@/lib/services/revalidate";

interface Props {
  investment: Investment;
  accounts: Account[];
  returnTo: string;
}

export default function InterestPaymentForm({ investment, accounts, returnTo }: Props) {
  const bankAccounts = accounts.filter((account) => account.kind === "bank");

  const methods = useForm<createCdaInterestPayment>({
    resolver: zodResolver(cdaInterestPaymentSchema),
    defaultValues: {
      account_id: investment.payout_account_id ?? "",
      amount: estimateInterest(investment),
      date: investment.next_interest_date
        ? `${investment.next_interest_date}T00:00`
        : nowForInput(),
      description: `Intereses CDA ${investment.name}`,
    },
  });

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = methods;

  const onSubmit = async (data: createCdaInterestPayment) => {
    try {
      await saveInterestPayment(investment.account_id, data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo registrar el cobro");
      return;
    }

    await revalidateMyDataAndRedirect(returnTo);
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="account_id">Cuenta de cobro</Label>
            <Controller
              name="account_id"
              control={control}
              render={({ field }) => (
                <AccountSelect
                  id="account_id"
                  accounts={bankAccounts}
                  value={field.value || undefined}
                  onChange={field.onChange}
                />
              )}
            />
            {errors.account_id && (
              <p className="text-sm text-destructive">{errors.account_id.message}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="date">Fecha</Label>
            <Controller
              name="date"
              control={control}
              render={({ field }) => (
                <DateTimePicker
                  id="date"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="amount">Monto</Label>
            <Controller
              name="amount"
              control={control}
              render={({ field }) => (
                <AmountInput id="amount" value={field.value} onChange={field.onChange} />
              )}
            />
            <p className="text-sm text-muted-foreground">
              Estimado: capital × tasa. Corregilo con lo que cobraste.
            </p>
            {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Descripción</Label>
            <Input id="description" {...register("description")} />
            {errors.description && (
              <p className="text-sm text-destructive">{errors.description.message}</p>
            )}
          </div>
        </div>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Registrando..." : "Registrar cobro"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
