import { Movement, MovementFilter, Type } from "@/lib/schemas/movements";
import { createClient } from "@/lib/supabase/server";
import { notFoundDetailMessage } from "@/lib/constants";
import { nextDay } from "@/lib/dashboard/date-range";

export const MOVEMENTS_PAGE_SIZE = 25;

const MOVEMENT_COLUMNS = `
  id,
  date,
  description,
  amount,
  type,
  account_id,
  movement_type_id,
  transfer_id,
  debt_id,
  created_at,
  updated_at,
  accounts!movements_account_id_fkey!inner(name,color,user_id),
  movement_types!inner(name,color),
  debts(id,name)
`;

export default async function getMovements(
  { movementTypeId, startDate, endDate, accountId, page }: MovementFilter,
  { orderBy = "date", type }: { orderBy?: "date" | "amount"; type?: Type } = {}
) {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  let query = supabase
    .from("movements")
    .select(MOVEMENT_COLUMNS, { count: "exact" });

  if (accountId) {
    query = query.eq("account_id", accountId);
  }

  if (movementTypeId) {
    query = query.eq("movement_type_id", movementTypeId);
  }

  if (type) {
    query = query.eq("type", type);
  }

  if (startDate) {
    query = query.gte("date", startDate);
  }

  if (endDate) {
    // Fin de rango exclusivo: `date` lleva hora, así que `<= endDate` perdería el último día.
    query = query.lt("date", nextDay(endDate));
  }

  const currentPage = page ?? 1;
  const from = (currentPage - 1) * MOVEMENTS_PAGE_SIZE;
  const to = from + MOVEMENTS_PAGE_SIZE - 1;

  const { data, error, count } = await query
    .eq("accounts.user_id", user.data.user.id)
    .order(orderBy, { ascending: false })
    // Desempate: sin esto el orden dentro de un mismo `date`/`amount` es arbitrario y la paginación puede repetir filas.
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    throw new Error(error.message);
  }

  return { data: data as unknown as Movement[], count: count ?? 0 };
}

export async function getMovementsTotals({
  movementTypeId,
  startDate,
  endDate,
  accountId,
}: Omit<MovementFilter, "page">) {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase.rpc("get_movements_totals", {
    p_account_id: accountId ?? undefined,
    p_movement_type_id: movementTypeId ?? undefined,
    p_start_date: startDate ?? undefined,
    p_end_date: endDate ?? undefined,
  });

  if (error) {
    throw new Error(error.message);
  }

  const row = data?.[0] ?? {
    income: 0,
    expense: 0,
  };

  return { income: row.income, expense: row.expense, net: row.income - row.expense };
}

/**
 * De los `external_id` candidatos, cuáles ya existen en la cuenta.
 *
 * Server-only, como el resto de este archivo. El wizard de importación (Client Component) la
 * invoca a través de `lib/services/movements.import-actions.ts`, no directamente: un `"use server"`
 * por función no alcanza cuando el módulo que la contiene también importa `next/headers`
 * (vía `createClient`) y ese módulo se referencia desde un Client Component — Next lo rechaza en
 * build. La Server Action necesita vivir en un archivo propio con `"use server"` a nivel de módulo.
 */
export async function getExistingExternalIds(accountId: string, externalIds: string[]) {
  if (externalIds.length === 0) {
    return [];
  }

  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase
    .from("movements")
    .select("external_id, accounts!movements_account_id_fkey!inner(user_id)")
    .eq("account_id", accountId)
    .eq("accounts.user_id", user.data.user.id)
    .in("external_id", externalIds);

  if (error) {
    throw new Error(error.message);
  }

  return (data as unknown as { external_id: string }[]).map((row) => row.external_id);
}

export async function getMovementById(id: string) {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase
    .from("movements")
    .select(MOVEMENT_COLUMNS)
    .eq("id", id)
    .eq("accounts.user_id", user.data.user.id)
    .single();

  if (error && error.details !== notFoundDetailMessage) {
    throw new Error(error.message);
  }

  if (error && error.details === notFoundDetailMessage) {
    return null;
  }

  return data as unknown as Movement;
}

/** Todos los pagos de una deuda, sin paginación (ver plan de deudas). */
export async function getMovementsByDebt(debtId: string) {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase
    .from("movements")
    .select(MOVEMENT_COLUMNS)
    .eq("debt_id", debtId)
    .eq("accounts.user_id", user.data.user.id)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data as unknown as Movement[];
}

export const CALENDAR_MAX_ROWS = 1000;

/**
 * Movimientos de un rango para la vista calendario: sin paginar (la grilla necesita todos los de
 * la semana), con el tope de `db.max_rows` de PostgREST. `truncated` avisa si hay más filas que
 * las devueltas. La usa también el prompt de IA (`generateMovementsPrompt`): un cambio acá
 * cambia ambos. No reutilizar `getMovements`: su orden es descendente y su página es fija.
 */
export async function getCalendarMovements({
  accountId,
  movementTypeId,
  startDate,
  endDate,
}: {
  accountId: string | undefined;
  movementTypeId: string | undefined;
  startDate: string;
  endDate: string;
}) {
  const supabase = await createClient();
  const user = await supabase.auth.getUser();

  if (!user.data.user) {
    throw new Error("User not authenticated");
  }

  let query = supabase
    .from("movements")
    .select(MOVEMENT_COLUMNS, { count: "exact" });

  if (accountId) {
    query = query.eq("account_id", accountId);
  }

  if (movementTypeId) {
    query = query.eq("movement_type_id", movementTypeId);
  }

  const { data, error, count } = await query
    .eq("accounts.user_id", user.data.user.id)
    .gte("date", startDate)
    // Fin de rango exclusivo (ver regla de fechas de CLAUDE.md).
    .lt("date", nextDay(endDate))
    .order("date", { ascending: true })
    .order("created_at", { ascending: true })
    .range(0, CALENDAR_MAX_ROWS - 1);

  if (error) {
    throw new Error(error.message);
  }

  const rows = data as unknown as Movement[];

  return { data: rows, truncated: (count ?? 0) > rows.length };
}
