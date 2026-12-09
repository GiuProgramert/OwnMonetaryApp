"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Controller, FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import DateTimePicker from "@/components/date-time-picker";
import DecimalInput from "@/components/decimal-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/dashboard/format";
import { formatUnits, signedCurrency, valueFor } from "@/lib/investments/fund";
import { nowForInput } from "@/lib/movements/datetime";
import {
  fundValuationSchema,
  type createFundValuation,
  type Investment,
} from "@/lib/schemas/investments";
import { registerFundValuation } from "@/lib/services/investments.client";
import { revalidateMyDataAndRedirect } from "@/lib/services/revalidate";

interface Props {
  investment: Investment;
  returnTo: string;
}

export default function ValuationForm({ investment, returnTo }: Props) {
  const methods = useForm<createFundValuation>({
    resolver: zodResolver(fundValuationSchema),
    defaultValues: { unit_value: undefined, date: nowForInput() },
  });

  const {
    control,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = methods;

  const units = investment.fund_units ?? 0;
  const unitValue = watch("unit_value");
  const hasUnitValue = typeof unitValue === "number" && unitValue > 0;

  if ((investment.fund_missing_unit_values ?? 0) > 0) {
    return (
      <p className="text-sm">
        Hay aportes o retiros sin valor cuota. Completalos en el detalle del fondo.{" "}
        <Link
          href={`/protected/investments/${investment.account_id}`}
          className="underline"
        >
          Ir al detalle
        </Link>
      </p>
    );
  }

  const onSubmit = async (data: createFundValuation) => {
    try {
      await registerFundValuation(investment.account_id, data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el valor");
      return;
    }

    await revalidateMyDataAndRedirect(returnTo);
  };

  return (
    <FormProvider {...methods}>
      <p className="text-sm text-muted-foreground mb-4">
        {formatUnits(units)} cuotapartes · valor registrado {formatCurrency(investment.current_balance)}
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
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
        </div>

        {hasUnitValue && (
          <p className="text-sm" data-testid="valuation-preview">
            {formatUnits(units)} cuotapartes ×{" "}
            {unitValue.toLocaleString("es-PY", { maximumFractionDigits: 6 })} ={" "}
            {formatCurrency(valueFor(units, unitValue))} (
            {signedCurrency(valueFor(units, unitValue) - investment.current_balance)})
          </p>
        )}

        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Guardando..." : "Actualizar valor"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
