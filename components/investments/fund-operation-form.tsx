"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import AccountSelect from "@/components/account-select";
import AmountInput from "@/components/amount-input";
import DateTimePicker from "@/components/date-time-picker";
import DecimalInput from "@/components/decimal-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatUnits, unitsFor } from "@/lib/investments/fund";
import { nowForInput } from "@/lib/movements/datetime";
import type { Account } from "@/lib/schemas/accounts";
import {
  fundOperationSchema,
  type createFundOperation,
  type Investment,
} from "@/lib/schemas/investments";
import { createFundOperation as saveFundOperation } from "@/lib/services/investments.client";
import { revalidateMyDataAndRedirect } from "@/lib/services/revalidate";

interface Props {
  investment: Investment;
  accounts: Account[];
  direction: "in" | "out";
  returnTo: string;
}

export default function FundOperationForm({ investment, accounts, direction, returnTo }: Props) {
  const bankAccounts = accounts.filter((account) => account.kind === "bank");
  const isIn = direction === "in";

  const methods = useForm<createFundOperation>({
    resolver: zodResolver(fundOperationSchema),
    defaultValues: {
      direction,
      bank_account_id: "",
      amount: 0,
      unit_value: undefined,
      date: nowForInput(),
      description: isIn ? `Aporte a ${investment.name}` : `Retiro de ${investment.name}`,
    },
  });

  const {
    control,
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = methods;

  const amount = watch("amount");
  const unitValue = watch("unit_value");
  const showUnits = amount > 0 && typeof unitValue === "number" && unitValue > 0;

  const onSubmit = async (data: createFundOperation) => {
    try {
      await saveFundOperation(investment.account_id, data);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo registrar la operación"
      );
      return;
    }

    await revalidateMyDataAndRedirect(returnTo);
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="bank_account_id">{isIn ? "Desde" : "Hacia"}</Label>
            <Controller
              name="bank_account_id"
              control={control}
              render={({ field }) => (
                <AccountSelect
                  id="bank_account_id"
                  accounts={bankAccounts}
                  value={field.value || undefined}
                  onChange={field.onChange}
                />
              )}
            />
            {errors.bank_account_id && (
              <p className="text-sm text-destructive">{errors.bank_account_id.message}</p>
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
            {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="unit_value">Valor cuota</Label>
            <Controller
              name="unit_value"
              control={control}
              render={({ field }) => (
                <DecimalInput
                  id="unit_value"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            {errors.unit_value && (
              <p className="text-sm text-destructive">{errors.unit_value.message}</p>
            )}
          </div>

          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="description">Descripción</Label>
            <Input id="description" {...register("description")} />
            {errors.description && (
              <p className="text-sm text-destructive">{errors.description.message}</p>
            )}
          </div>
        </div>

        {showUnits && (
          <p className="text-sm" data-testid="operation-preview">
            {isIn ? "Compra" : "Vende"} {formatUnits(unitsFor(amount, unitValue))} cuotapartes
          </p>
        )}

        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Registrando..." : isIn ? "Aportar" : "Retirar"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
