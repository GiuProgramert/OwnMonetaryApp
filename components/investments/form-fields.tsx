"use client";

import { Controller, useFormContext } from "react-hook-form";
import AccountSelect from "@/components/account-select";
import AmountInput from "@/components/amount-input";
import DatePicker from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { frequencyLabels, investmentKindLabel } from "@/lib/investments/kind";
import type { Account } from "@/lib/schemas/accounts";
import type { InterestFrequency } from "@/lib/schemas/investments";

/** Valores del formulario: la unión de las dos ramas de `investmentSchema`. */
export type InvestmentFormValues = {
  kind: "cda" | "mutual_fund";
  name: string;
  color: string;
  institution?: string;
  principal?: number;
  annual_rate?: number;
  start_date?: string;
  maturity_date?: string;
  interest_frequency?: InterestFrequency;
  payout_account_id?: string;
  funding_account_id?: string;
};

interface Props {
  accounts: Account[];
  /** El tipo no se cambia al editar. */
  kindDisabled?: boolean;
  /** Agrega "Cuenta de origen del capital" (solo CDA nuevo, no al convertir). */
  showFundingAccount?: boolean;
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="text-sm text-destructive">{message}</p>;
}

export default function InvestmentFormFields({
  accounts,
  kindDisabled,
  showFundingAccount,
}: Props) {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<InvestmentFormValues>();

  const kind = watch("kind");
  const color = watch("color");
  const bankAccounts = accounts.filter((account) => account.kind === "bank");

  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <div className="grid gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" {...register("name")} />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="color">Color</Label>
        <div className="flex gap-2 w-full">
          <Input id="color" type="color" {...register("color")} className="w-20 p-0" />
          <Input disabled value={color || "#000000"} aria-label="Código de color" />
        </div>
        <FieldError message={errors.color?.message} />
      </div>

      <div className="grid gap-2 sm:col-span-2">
        <Label htmlFor="kind">Tipo</Label>
        <Controller
          name="kind"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} disabled={kindDisabled}>
              <SelectTrigger id="kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cda">{investmentKindLabel("cda")}</SelectItem>
                <SelectItem value="mutual_fund">{investmentKindLabel("mutual_fund")}</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
      </div>

      {kind === "cda" && (
        <>
          <div className="grid gap-2">
            <Label htmlFor="institution">Entidad</Label>
            <Input id="institution" {...register("institution")} />
            <FieldError message={errors.institution?.message} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="principal">Capital</Label>
            <Controller
              name="principal"
              control={control}
              render={({ field }) => (
                <AmountInput id="principal" value={field.value} onChange={field.onChange} />
              )}
            />
            <FieldError message={errors.principal?.message} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="annual_rate">Tasa anual (%)</Label>
            <Input
              id="annual_rate"
              type="number"
              step="0.01"
              {...register("annual_rate", { valueAsNumber: true })}
            />
            <FieldError message={errors.annual_rate?.message} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="interest_frequency">Frecuencia de pago</Label>
            <Controller
              name="interest_frequency"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="interest_frequency" className="w-full">
                    <SelectValue placeholder="Elegí la frecuencia" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(frequencyLabels) as InterestFrequency[]).map((value) => (
                      <SelectItem key={value} value={value}>
                        {frequencyLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError message={errors.interest_frequency?.message} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="start_date">Inicio</Label>
            <Controller
              name="start_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  id="start_date"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <FieldError message={errors.start_date?.message} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="maturity_date">Vencimiento</Label>
            <Controller
              name="maturity_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  id="maturity_date"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <FieldError message={errors.maturity_date?.message} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="payout_account_id">Cuenta de cobro</Label>
            <Controller
              name="payout_account_id"
              control={control}
              render={({ field }) => (
                <AccountSelect
                  id="payout_account_id"
                  accounts={bankAccounts}
                  value={field.value || undefined}
                  onChange={field.onChange}
                />
              )}
            />
            <FieldError message={errors.payout_account_id?.message} />
          </div>

          {showFundingAccount && (
            <div className="grid gap-2">
              <Label htmlFor="funding_account_id">Cuenta de origen del capital</Label>
              <Controller
                name="funding_account_id"
                control={control}
                render={({ field }) => (
                  <AccountSelect
                    id="funding_account_id"
                    accounts={bankAccounts}
                    value={field.value || undefined}
                    onChange={field.onChange}
                  />
                )}
              />
              <FieldError message={errors.funding_account_id?.message} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
