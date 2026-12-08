import {
  cdaInterestPaymentSchema,
  fundOperationSchema,
  fundValuationSchema,
  investmentSchema,
} from "@/lib/schemas/investments";
import type {
  createCdaInterestPayment,
  createFundOperation,
  createFundValuation,
  createInvestment as createInvestmentInput,
} from "@/lib/schemas/investments";
import { createClient as createBrowserClient } from "@/lib/supabase/client";

function cdaArgs(data: createInvestmentInput) {
  if (data.kind === "cda") {
    return {
      p_institution: data.institution?.trim() ? data.institution.trim() : null,
      p_principal: data.principal,
      p_annual_rate: data.annual_rate,
      p_start_date: data.start_date,
      p_maturity_date: data.maturity_date,
      p_interest_frequency: data.interest_frequency,
      p_payout_account_id: data.payout_account_id,
    };
  }

  return {
    p_institution: null,
    p_principal: null,
    p_annual_rate: null,
    p_start_date: null,
    p_maturity_date: null,
    p_interest_frequency: null,
    p_payout_account_id: null,
  };
}

/** `accountId` presente = convertir una cuenta bancaria existente; ausente = inversión nueva. */
export async function createInvestment(params: createInvestmentInput, accountId?: string) {
  const supabase = createBrowserClient();
  const parsed = investmentSchema.safeParse(params);

  if (!parsed.success) {
    throw new Error("Invalid input");
  }

  const data = parsed.data;
  const args = cdaArgs(data);

  // Los tipos generados no marcan los parámetros como nullables aunque la RPC los acepte.
  const { data: id, error } = await supabase.rpc("create_investment", {
    p_account_id: accountId ?? null,
    p_name: data.name,
    p_color: data.color,
    p_kind: data.kind,
    ...args,
    p_funding_account_id:
      data.kind === "cda" && data.funding_account_id ? data.funding_account_id : null,
  } as never);

  if (error) {
    throw new Error(error.message);
  }

  return id as string;
}

export async function updateInvestment(accountId: string, params: createInvestmentInput) {
  const supabase = createBrowserClient();
  const parsed = investmentSchema.safeParse(params);

  if (!parsed.success) {
    throw new Error("Invalid input");
  }

  const data = parsed.data;

  // Mismo motivo que en `createInvestment` para el cast.
  const { error } = await supabase.rpc("update_investment", {
    p_account_id: accountId,
    p_name: data.name,
    p_color: data.color,
    ...cdaArgs(data),
  } as never);

  if (error) {
    throw new Error(error.message);
  }
}

export async function createCdaInterestPayment(
  cdaAccountId: string,
  params: createCdaInterestPayment
) {
  const supabase = createBrowserClient();
  const parsed = cdaInterestPaymentSchema.safeParse(params);

  if (!parsed.success) {
    throw new Error("Invalid input");
  }

  const { data, error } = await supabase.rpc("create_cda_interest_payment", {
    p_cda_account_id: cdaAccountId,
    p_account_id: parsed.data.account_id,
    p_amount: parsed.data.amount,
    p_date: parsed.data.date,
    p_description: parsed.data.description,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function registerFundValuation(accountId: string, params: createFundValuation) {
  const supabase = createBrowserClient();
  const parsed = fundValuationSchema.safeParse(params);

  if (!parsed.success) {
    throw new Error("Invalid input");
  }

  const { data, error } = await supabase.rpc("register_fund_valuation", {
    p_account_id: accountId,
    p_unit_value: parsed.data.unit_value,
    p_date: parsed.data.date,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function createFundOperation(fundAccountId: string, params: createFundOperation) {
  const supabase = createBrowserClient();
  const parsed = fundOperationSchema.safeParse(params);

  if (!parsed.success) {
    throw new Error("Invalid input");
  }

  const { data, error } = await supabase.rpc("create_fund_operation", {
    p_fund_account_id: fundAccountId,
    p_bank_account_id: parsed.data.bank_account_id,
    p_direction: parsed.data.direction,
    p_amount: parsed.data.amount,
    p_unit_value: parsed.data.unit_value,
    p_date: parsed.data.date,
    p_description: parsed.data.description,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/** Escribe solo `fund_unit_value`, como `updateMovementDate` con `date`. */
export async function updateFundUnitValue(movementId: string, value: number) {
  const supabase = createBrowserClient();

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("El valor cuota debe ser mayor a cero");
  }

  const { error } = await supabase
    .from("movements")
    .update({ fund_unit_value: value })
    .eq("id", movementId);

  if (error) {
    throw new Error(error.message);
  }
}
