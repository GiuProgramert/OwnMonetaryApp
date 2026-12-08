import { z } from "zod";
import { hexColorRegex } from "@/lib/constants";
import type { AccountKind } from "@/lib/schemas/accounts";

export const interestFrequencyEnum = z.enum([
  "monthly",
  "quarterly",
  "semiannual",
  "annual",
  "at_maturity",
]);

export type InterestFrequency = z.infer<typeof interestFrequencyEnum>;

const nameField = z
  .string()
  .min(1, "El nombre es requerido")
  .max(100, "El nombre es muy largo");

const colorField = z
  .string()
  .min(1, "El color es requerido")
  .max(7, "El color debe tener 7 caracteres como máximo")
  .regex(hexColorRegex, "Formato de color inválido");

const dateField = z
  .string()
  .min(1, "La fecha es requerida")
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha no es válida");

const dateTimeField = z.string().min(1, "La fecha es requerida");

const cdaSchema = z
  .object({
    kind: z.literal("cda"),
    name: nameField,
    color: colorField,
    institution: z.string().max(100, "La entidad es muy larga").optional(),
    principal: z.int().positive("El capital debe ser mayor a cero"),
    annual_rate: z
      .number("La tasa debe estar entre 0 y 100")
      .gt(0, "La tasa debe estar entre 0 y 100")
      .max(100, "La tasa debe estar entre 0 y 100"),
    start_date: dateField,
    maturity_date: dateField,
    interest_frequency: interestFrequencyEnum,
    payout_account_id: z.uuid("Elegí la cuenta de cobro"),
    // Obligatorio solo al crear un CDA nuevo: lo exigen el formulario de alta y la RPC.
    funding_account_id: z.union([z.uuid(), z.literal("")]).optional(),
  })
  .refine((v) => v.maturity_date > v.start_date, {
    path: ["maturity_date"],
    message: "El vencimiento debe ser posterior al inicio",
  });

const mutualFundSchema = z.object({
  kind: z.literal("mutual_fund"),
  name: nameField,
  color: colorField,
});

export const investmentSchema = z.discriminatedUnion("kind", [cdaSchema, mutualFundSchema]);

export type createInvestment = z.infer<typeof investmentSchema>;

export const cdaInterestPaymentSchema = z.object({
  account_id: z.uuid("Elegí la cuenta de cobro"),
  amount: z.int().positive("El monto debe ser un número entero positivo"),
  date: dateTimeField,
  description: z
    .string()
    .min(1, "La descripción es requerida")
    .max(255, "La descripción es muy larga"),
});

export type createCdaInterestPayment = z.infer<typeof cdaInterestPaymentSchema>;

export const fundValuationSchema = z.object({
  unit_value: z.number("El valor cuota es requerido").positive("El valor cuota debe ser mayor a cero"),
  date: dateTimeField,
});

export type createFundValuation = z.infer<typeof fundValuationSchema>;

export const fundOperationSchema = z.object({
  direction: z.enum(["in", "out"]),
  bank_account_id: z.uuid("Elegí una cuenta"),
  amount: z.int().positive("El monto debe ser un número entero positivo"),
  unit_value: z.number("El valor cuota es requerido").positive("El valor cuota debe ser mayor a cero"),
  date: dateTimeField,
  description: z
    .string()
    .min(1, "La descripción es requerida")
    .max(255, "La descripción es muy larga"),
});

export type createFundOperation = z.infer<typeof fundOperationSchema>;

/** Fila de `get_investments_status`: una inversión con todo lo que se calcula al leer. */
export type Investment = {
  account_id: string;
  name: string;
  color: string;
  kind: Exclude<AccountKind, "bank">;
  current_balance: number;
  // CDA (null en fondos)
  institution: string | null;
  principal: number | null;
  annual_rate: number | null;
  start_date: string | null;
  maturity_date: string | null;
  interest_frequency: InterestFrequency | null;
  payout_account_id: string | null;
  payout_account_name: string | null;
  returns_total: number;
  interest_payments_count: number;
  next_interest_date: string | null;
  // Fondo (null en CDA)
  fund_units: number | null;
  fund_net_invested: number | null;
  fund_missing_unit_values: number | null;
  fund_last_unit_value: number | null;
  fund_last_unit_value_date: string | null;
};

/** Movimiento del detalle de una inversión: rendimiento, aporte o retiro. */
export type InvestmentMovement = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "credit" | "debit";
  transfer_id: string | null;
  fund_unit_value: number | null;
  account_id: string;
  accounts: { name: string; color: string };
};
