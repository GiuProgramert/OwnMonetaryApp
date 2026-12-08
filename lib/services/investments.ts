import type { Investment, InvestmentMovement } from "@/lib/schemas/investments";
import { createClient } from "@/lib/supabase/server";

const INVESTMENT_MOVEMENT_COLUMNS =
  "id,date,description,amount,type,transfer_id,fund_unit_value,account_id,accounts!movements_account_id_fkey!inner(name,color)";

export async function getInvestments(): Promise<Investment[]> {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase.rpc("get_investments_status");

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as unknown as Investment[];
}

export async function getInvestmentById(id: string): Promise<Investment | null> {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase.rpc("get_investments_status", {
    p_account_id: id,
  });

  if (error) {
    throw new Error(error.message);
  }

  const row = (data ?? [])[0] as unknown as Investment | undefined;

  return row ?? null;
}

/**
 * Movimientos del detalle de una inversión: `returns` son los rendimientos (intereses del CDA o
 * ajustes de valor del fondo) y `operations` los aportes y retiros (solo fondos).
 */
export async function getInvestmentMovements(
  id: string,
  kind: Investment["kind"]
): Promise<{ returns: InvestmentMovement[]; operations: InvestmentMovement[] }> {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const returnsQuery = await supabase
    .from("movements")
    .select(INVESTMENT_MOVEMENT_COLUMNS)
    .eq("investment_account_id", id)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (returnsQuery.error) {
    throw new Error(returnsQuery.error.message);
  }

  let operations: InvestmentMovement[] = [];

  if (kind === "mutual_fund") {
    const operationsQuery = await supabase
      .from("movements")
      .select(INVESTMENT_MOVEMENT_COLUMNS)
      .eq("account_id", id)
      .is("investment_account_id", null)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (operationsQuery.error) {
      throw new Error(operationsQuery.error.message);
    }

    operations = (operationsQuery.data ?? []) as unknown as InvestmentMovement[];
  }

  return {
    returns: (returnsQuery.data ?? []) as unknown as InvestmentMovement[],
    operations,
  };
}
