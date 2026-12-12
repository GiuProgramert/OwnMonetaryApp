"use server";

import { z } from "zod";
import { buildMovementsPrompt } from "@/lib/movements/ai-prompt";
import { getAccountById } from "@/lib/services/accounts";
import { getDebts } from "@/lib/services/debts";
import { getMovementTypeById } from "@/lib/services/movement-types";
import { getCalendarMovements, getMovementsTotals } from "@/lib/services/movements";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const inputSchema = z.object({
  accountId: z.uuid().optional(),
  movementTypeId: z.uuid().optional(),
  startDate: z.string().regex(dateRegex),
  endDate: z.string().regex(dateRegex),
});

export type GenerateMovementsPromptResult =
  | { ok: true; prompt: string | null; count: number; truncated: boolean }
  | { ok: false; error: string };

/** Server Action: arma el prompt de IA con los movimientos del rango ya resuelto por la página. */
export async function generateMovementsPrompt(input: {
  accountId?: string;
  movementTypeId?: string;
  startDate: string;
  endDate: string;
}): Promise<GenerateMovementsPromptResult> {
  const parsed = inputSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Filtros inválidos" };
  }

  const { accountId, movementTypeId, startDate, endDate } = parsed.data;

  try {
    const { data: movements, truncated } = await getCalendarMovements({
      accountId,
      movementTypeId,
      startDate,
      endDate,
    });

    if (movements.length === 0) {
      return { ok: true, prompt: null, count: 0, truncated: false };
    }

    const [totals, debts, account, movementType] = await Promise.all([
      getMovementsTotals({ accountId, movementTypeId, startDate, endDate }),
      getDebts(),
      accountId ? getAccountById(accountId) : null,
      movementTypeId ? getMovementTypeById(movementTypeId) : null,
    ]);

    return {
      ok: true,
      prompt: buildMovementsPrompt({
        range: { startDate, endDate },
        accountName: account?.name ?? null,
        movementTypeName: movementType?.name ?? null,
        movements,
        truncated,
        totals,
        debts,
      }),
      count: movements.length,
      truncated,
    };
  } catch {
    return { ok: false, error: "No se pudo generar el prompt" };
  }
}
